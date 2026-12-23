// What Jarvis must ask the owner about first, with a spoken yes. Everything else is checked by Claude Code's own
// auto mode. Text on a web page or in a customer's message can try to steer it, so anything that leaves the
// laptop, spends money or cannot be undone stops here.
import { existsSync } from 'node:fs';
import { resolve, sep } from 'node:path';

const SHELL = [
  [/\b(?:rm|rmdir|unlink|shred|trash|srm)\s|\bdel\s|\berase\s|remove-item|\brd\s|clear-content|\bfind\b.*-delete|rmtree|unlinksync|rmsync|\bempty (?:the )?trash/i, 'delete something'],
  [/\bsudo\b|\bdoas\b|runas|set-executionpolicy|\bchmod\s+-R|\bchown\b|\bspctl\b|\bcsrutil\b|\btccutil\b/i, 'change system protection'],
  [/\b(?:shutdown|reboot|halt|logout)\b|restart-computer|stop-computer/i, 'turn the laptop off or restart it'],
  [/\bkillall?\b|\bpkill\b|taskkill|stop-process/i, 'close a running program'],
  [/\b(?:diskutil|mkfs|fdisk|dd)\s|\bformat\s+[a-z]:/i, 'change a disk'],
  [/\|\s*(?:sudo\s+)?(?:ba|z|da)?sh\b|\biex\b|invoke-expression|\bbase64\s+(?:-d|--decode)/i, 'run a downloaded script'],
  [/\b(?:brew|npm|pnpm|yarn|pip3?|winget|choco|scoop|apt|cargo)\s+(?:-\S+\s+)*(?:install|add|i|uninstall|remove)\b/i, 'install or remove software'],
  [/\bgit\s+(?:-\S+\s+)*(?:push|reset\s+--hard|clean)\b|\bgh\s+(?:pr|repo|release)\s+(?:create|merge|delete)/i, 'change a code project online'],
  [/\bcurl\b.*(?:\s-(?:d|F|T|X)\b|--data|--form|--upload|--request)|invoke-(?:webrequest|restmethod).*-(?:method|body)|\b(?:scp|rsync|sftp|ftp|nc)\s/i, 'send data out of the laptop'],
  [/\b(?:mail|sendmail|powershell).*\b(?:send|imessage|outgoing message)\b|\bosascript\b[\s\S]*\b(?:send|imessage|outgoing message)\b/i, 'send a message'],
  [/\bosascript\b[\s\S]*\bdelete\b|\bto (?:the )?trash\b/i, 'delete something'],
  [/\bopen\b[^;&|\n]*\b(?:tel|sms|imessage|facetime(?:-audio)?):/i, 'call or message somebody'],
  [/\bshortcuts\s+run\b/i, 'run a shortcut'],
  [/(?:^|[;&|]\s*)lpr?\s/i, 'print something'],
  [/\bosascript\b[\s\S]*\b(?:keystroke|key ?code)\b[\s\S]*?(?:\b(?:36|76)\b|\breturn\b|\benter\b)/i, 'press enter in an app'],
  [/\bshortcuts:\/\//i, 'run a shortcut'],
  [/\bmv\b.*\.Trash\b/i, 'delete something'],
  [/\bcurl\b.*(?:\s-\w*X\s*(?:POST|PUT|PATCH|DELETE)|\s--json\b)|\bwget\b.*--(?:post|body|method)/, 'send data out of the laptop'], // no i here: curl -x is something else
  [/launchctl|crontab|schtasks|\bdefaults\s+write|\breg\s+(?:add|delete)|new-service/i, 'change what starts by itself'],
  [/\bsecurity\s+(?:find|dump)|\bcmdkey\b|\.(?:ssh|aws|gnupg|acx)\b|(?<!process)\.env\b|(?<!\w)\.key\b|\blogin data\b|\bcookies\b|\.credentials\b/i, 'open saved logins'],
];
const SECRET = /(?:^|[\\/])(?:\.ssh|\.aws|\.gnupg|keychains?|\.acx|\.key|\.env[^\\/]*|login data|cookies|\.credentials\.json)(?:[\\/]|$)/i;
const READS = /^(?:graphql_(?:query|schema)|get|list|search|read|query|find|fetch|show|describe|browse|preview|explore|check|count|view|balance|status|help|guide|open|store|info|use_skill$|switch_shop$)/i;
const WRITES = /send|reply|forward|publish|create|update|edit|delete|remove|(?:^|_)(?:set|add|put|post|run|move|book|share|write|pay|buy)(?:_|$)|charge|refund|cancel|launch|generate|execute|upload|archive|mutation|invite|trash|approve|dismiss|invoke|deploy|purchase|pause|resume/i;
/** Harmless, though their names sound like a change: music, prices, waiting. */
const EASY = /^(?:(?:pause|resume|start|transfer)_playback|skip_to_(?:next|previous)|seek_to_position|set_(?:volume|shuffle|repeat|sleep_timer)|clear_sleep_timer|add_to_queue|suggest_time|jobs_wait|models_explore|apps_(?:search|describe)|estimate_\w+_cost|meta_ads_(?:read|tools)|ads_studio_(?:quote|get_\w+|list_\w+)|tiktok_(?:accounts|publish_status)|video_analysis_(?:status|jobs)|transactions|workspace_usage|research_\w+|compare_brands|get_\w+_(?:job|status)|(?:moodboard|website|video_generation)_status|job_display|workspace_credits|show_plans_and_credits)$/;

const bare = (t) => String(t).toLowerCase().replace(/['’]/g, '').match(/[\p{L}\p{N}]+/gu) ?? [];
const FILL = new Set('a an and the to it is are was be of in on at for so that this we you i me my your our us they them he she him her hi hey hello dear thanks thank please just ok okay will can do have has'.split(' '));
const NOT = new Set('not no never cannot cant wont dont doesnt didnt isnt arent wasnt havent hasnt without'.split(' ')), nots = (t) => bare(t).filter((w) => NOT.has(w)).length;
/** An order, and not a question about one, a draft or a "not yet". */
const ORDER = /(?:^|[.,!?]\s*|\b(?:and|then|please|jarvis|just|you|go|also|now|okay|ok|yes|yeah)\s+)(?:tell|say|send|reply|answer|message|text|write|let)\b/i, HOLD = /\b(?:did|should|shall|would) (?:you|i|we)\b|\bdraft\b|\byet\b|\b(?:do not|don['’]?t|before you) (?:send|tell|write|reply|say|text|message)\b/i;
/** The owner said to send it, to whom, and gave the words himself: then asking again is a waste of their time. Anything Jarvis added needs a yes. */
export function ordered(said, to, text) {
  const s = new Set(bare(said)), name = bare(to).filter((w) => w.length > 1), m = [...new Set(bare(text))].filter((w) => !FILL.has(w) && !name.includes(w));
  if (!ORDER.test(said) || HOLD.test(said) || nots(said) !== nots(text) || !name.length || !name.some((w) => s.has(w)) || m.length < 2) return false;
  if (m.some((w) => /\d|^(?:free|discount|replace|guarante|return|cancel)/.test(w) && !s.has(w)) || /refund|money back|chargeback|dispute|lawyer|court/i.test(text)) return false; // a number they did not say, or something that is only theirs to write
  return m.filter((w) => s.has(w)).length / m.length >= 0.7;
}

/** Why a tool call needs the owner's yes, in plain words. '' when it does not. */
export function needsYes(tool, input = {}, home = '') {
  if (/^(?:Bash|PowerShell|Monitor|mcp__jarvis__terminal)$/.test(tool)) {
    const line = `${String(input.command ?? '').replace(/\\\r?\n/g, ' ')} `; // a command that goes on on the next line is one command
    return SHELL.find(([re]) => re.test(line))?.[1] ?? '';
  }
  const file = String(input.file_path ?? input.notebook_path ?? input.path ?? '');
  if (/^(?:Read|Grep|Glob|Write|Edit|NotebookEdit)$/.test(tool)) {
    if (SECRET.test(file)) return 'open saved logins';
    if (tool === 'Write' && file && existsSync(file) && !(home && resolve(file).startsWith(resolve(home) + sep))) return 'replace a file that is already there';
    return '';
  }
  const mcp = /^mcp__(.+?)__(.+)$/.exec(tool);
  if (!mcp) return '';
  if (mcp[1] === 'jarvis' && mcp[2] === 'mac') return SECRET.test(String(input.what ?? '')) ? 'open saved logins' : input.do === 'shortcut' && input.what ? 'run a shortcut' : '';
  if (mcp[1] === 'jarvis') return mcp[2] === 'send_to_customer' ? 'send a message to a customer' : mcp[2] === 'whatsapp_send' ? 'send this on WhatsApp Business' : mcp[2] === 'forget' ? 'delete a memory' : '';
  const name = mcp[2].replace(/([a-z])([A-Z])/g, '$1_$2').toLowerCase().replace(/-/g, '_');
  const own = `${mcp[1].replace(/^claude_ai_/, '').toLowerCase().split(/[-_ ]/)[0]}_`, plain = name.startsWith(own) ? name.slice(own.length) : name; // some put their own name before each tool
  return EASY.test(plain) || (READS.test(plain) && !WRITES.test(plain)) ? '' : `use ${mcp[1].replace(/^claude_ai_/, '').replace(/_/g, ' ')} to ${name.replace(/_/g, ' ')}`;
}
