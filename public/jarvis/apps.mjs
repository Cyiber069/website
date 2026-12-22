// Everything he can be connected to, for the screen "My apps" and for connect_app. How: a slug of Claude's own list, an
// address for a service that is not in it, a page he reads in the browser where the owner is signed in, or built in to the Mac.
export const APPS = [
  ['Shopify', 'orders, products, customers and sales', { slug: 'shopify' }],
  ['Gmail', 'reads, writes and sends email after your yes', { slug: 'gmail' }],
  ['Google Calendar', 'your real day, and new meetings', { slug: 'google-calendar' }],
  ['Google Drive', 'finds and reads your files', { slug: 'google-drive' }],
  ['Google Sheets', 'reads and fills your sheets', { slug: 'google-sheets' }],
  ['Meta Ads', 'Facebook and Instagram ads: what they cost and bring in', { at: 'https://mcp.facebook.com/ads' }],
  ['TikTok for Business', 'TikTok ads: what they cost and bring in', { slug: 'tiktok-for-business' }],
  ['Canva', 'makes and changes designs', { slug: 'canva' }],
  ['Higgsfield', 'makes pictures and videos, and gets TikToks ready', { at: 'https://mcp.higgsfield.ai/mcp' }],
  ['Spotify', 'plays what you say', { slug: 'spotify' }],
  ['vidIQ', 'YouTube ideas and search words', { slug: 'vidiq' }],
  ['Klaviyo', 'email campaigns, only if your shop uses it', { slug: 'klaviyo' }],
  ['Xero', 'your books, only if they are there', { slug: 'xero' }],
  ['Stripe', 'payments, only if you have it', { slug: 'stripe' }],
  ['Wise', 'balances and payments. Pick the rights to read only', { at: 'https://mcp.wise.com/mcp' }],
  ['Whop', 'members and payments', { at: 'https://mcp.whop.com/mcp' }],
  ['Notion', 'your pages', { slug: 'notion' }],
  ['Slack', 'your team chats', { slug: 'slack' }],
  ['Zapier', 'thousands of other apps with one sign in', { slug: 'zapier' }],
  ['Instagram', 'views, comments and messages', { page: 'https://www.instagram.com/accounts/insights/' }],
  ['TikTok Studio', 'views and comments', { page: 'https://www.tiktok.com/tiktokstudio/analytics' }],
  ['TikTok Shop', 'orders, payouts and shop health', { page: 'https://seller-uk.tiktok.com/' }],
  ['YouTube Studio', 'views and comments', { page: 'https://studio.youtube.com/' }],
  ['Google Analytics', 'who visits the shop', { page: 'https://analytics.google.com/' }],
  ['Search Console', 'what people search before they find you', { page: 'https://search.google.com/search-console' }],
  ['Alibaba', 'supplier chats and prices', { page: 'https://message.alibaba.com/' }],
  ['17track', 'where any parcel is', { page: 'https://t.17track.net/en' }],
  ['Royal Mail Click and Drop', 'labels and parcels', { page: 'https://business.parcel.royalmail.com/' }],
  ['Telegram', 'your chats', { page: 'https://web.telegram.org/' }],
  ['Discord', 'your servers', { page: 'https://discord.com/channels/@me' }],
].map(([name, can, how]) => ({ name, can, ...how }));

/** Where the owner presses Connect. */
export const linkOf = (a) => a.page ?? (a.slug ? `https://claude.ai/directory/connectors/${a.slug}` : `https://claude.ai/customize/connectors?${new URLSearchParams({ modal: 'add-custom-connector', connectorName: a.name, connectorUrl: a.at })}`);
const flat = (t) => String(t).toLowerCase().replace(/[^a-z0-9]/g, '');
/** on, out (known to Claude but signed out), browser, or off. */
export function stateOf(a, services = []) { if (a.page) return 'browser'; const s = services.filter((x) => flat(x.name).startsWith(flat(a.name))); return s.some((x) => x.ok) ? 'on' : s.length ? 'out' : 'off'; }
export const appCalled = (name) => { const n = flat(name); return n ? APPS.find((a) => flat(a.name) === n) ?? APPS.find((a) => flat(a.name).includes(n) || n.includes(flat(a.name))) ?? null : null; };
