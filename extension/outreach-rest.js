// The resting tab says why it is resting and when it looks again (from the outreach loop's own state).
const WHY = {
  off: 'Creator outreach is switched off on the dashboard.',
  paused: 'Paused on the dashboard. Press Resume there to carry on.',
  busy: 'Waiting a little between steps, like a person would.',
  pace: 'Waiting a little between steps, like a person would.',
  done_today: 'All of today\'s messages are sent. It starts again after midnight UK time.',
  nothing: 'Nothing to do right now. It sends at most 3 messages an hour and looks for new creators in between.',
  other_laptop: 'Another laptop answers TikTok, so outreach runs there.',
  agent_off: 'The agent is switched off on the dashboard.',
};
async function show() {
  const s = (await chrome.storage.session.get('outreach_lane')).outreach_lane || {};
  let t = s.why === 'stopped' ? `Stopped: ${s.say || 'TikTok did not let it carry on'}. Press Resume on the Creator outreach screen.` : WHY[s.why] || '';
  if (s.step) t = s.step.step === 'send' ? 'Sending a message now.' : 'Looking for creators now.';
  else if (t && s.next_at > Date.now()) t += ` Next look at ${new Date(s.next_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.`;
  document.getElementById('why').textContent = t ? `Right now: ${t}` : '';
}
show();
chrome.storage.onChanged.addListener((_c, area) => { if (area === 'session') show(); });
