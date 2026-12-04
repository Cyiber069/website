// Live Roblox chart data from Roblox's public explore API. Nothing here is estimated or invented:
// "change" is the difference in live players between this fetch and the previous saved one.
const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');
const { DATA_DIR } = require('./store');

const URL = 'https://apis.roblox.com/explore-api/v1/get-sorts?sessionId=4f1c2c1e-6d1b-4b7e-9a57-0d6f1f2a9c11';
const FILE = path.join(DATA_DIR, 'market.json');
const TTL = 10 * 60 * 1000;

let cache = null;
try { cache = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch {}

function getJson(url) {
  return fetch(url, { signal: AbortSignal.timeout(20000) }).then(r => {
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.json();
  }).catch(() => new Promise((res, rej) => {
    // Fallback for machines where Node cannot reach the network directly (proxy setups).
    execFile('curl', ['-s', '-m', '25', url], { maxBuffer: 32 * 1024 * 1024 }, (err, out) => {
      if (err) return rej(new Error('Could not reach Roblox'));
      try { res(JSON.parse(out)); } catch { rej(new Error('Roblox returned an unreadable response')); }
    });
  }));
}

async function get(force) {
  if (cache && !force && Date.now() - cache.fetchedAt < TTL) return cache;
  const raw = await getJson(URL);
  const prev = cache && cache.players ? cache : null;
  const players = {};
  const sorts = (raw.sorts || []).filter(s => Array.isArray(s.games) && s.games.length).map(s => ({
    id: String(s.sortId), name: String(s.sortDisplayName || s.sortId),
    games: s.games.map((g, i) => {
      players[g.universeId] = Number(g.playerCount) || 0;
      const before = prev ? prev.players[g.universeId] : undefined;
      const votes = (g.totalUpVotes || 0) + (g.totalDownVotes || 0);
      return { rank: i + 1, universeId: Number(g.universeId), placeId: Number(g.rootPlaceId), name: String(g.name || ''), players: Number(g.playerCount) || 0,
        change: before === undefined ? null : (Number(g.playerCount) || 0) - before,
        likePct: votes ? Math.round(100 * g.totalUpVotes / votes) : null, genre: String(g.genreL1 || '') };
    }),
  }));
  // Age, visits and favourites for every charted game (public games API, 50 ids per request).
  const ids = [...new Set(sorts.flatMap(s => s.games.map(g => g.universeId)))];
  const details = (cache && cache.details) || {};
  for (let i = 0; i < ids.length; i += 50) {
    try {
      const r = await getJson('https://games.roblox.com/v1/games?universeIds=' + ids.slice(i, i + 50).join(','));
      for (const g of r.data || []) details[g.id] = { created: g.created, visits: g.visits, favourites: g.favoritedCount };
    } catch {} // details are extra; the charts still work without them
  }
  // Player history, so growth over about a day can be shown. shortcut: kept for 2 days in the market file, move to a proper store if longer trends are needed.
  const now = Date.now(), history = (cache && cache.history) || {};
  for (const id of ids) history[id] = (history[id] || []).filter(([t]) => now - t < 2 * 864e5).concat([[now, players[id]]]);
  for (const id of Object.keys(history)) if (!players[id] && now - history[id][history[id].length - 1][0] > 2 * 864e5) delete history[id];
  const growth = (id) => { // percent change in live players against the reading closest to 24 hours ago (at least 6 hours old)
    const old = (history[id] || []).filter(([t]) => now - t >= 6 * 36e5).sort((x, y) => Math.abs(now - x[0] - 864e5) - Math.abs(now - y[0] - 864e5))[0];
    return old && old[1] > 0 ? Math.round(100 * (players[id] - old[1]) / old[1]) : null;
  };
  for (const s of sorts) for (const g of s.games) {
    const d = details[g.universeId] || {};
    Object.assign(g, { ageDays: d.created ? Math.floor((now - Date.parse(d.created)) / 864e5) : null, visits: d.visits ?? null, favourites: d.favourites ?? null, growthPct: growth(g.universeId) });
  }
  const all = [...new Map(sorts.flatMap(s => s.games).map(g => [g.universeId, g])).values()];
  const ranked = (list) => list.slice(0, 60).map((g, i) => Object.assign({}, g, { rank: i + 1 }));
  sorts.unshift(
    { id: 'new-rising', name: 'New and rising', games: ranked(all.filter(g => g.ageDays !== null && g.ageDays <= 60).sort((x, y) => y.players - x.players)) },
    { id: 'fastest-growing', name: 'Fastest growing', games: ranked(all.filter(g => g.growthPct !== null && g.players >= 500).sort((x, y) => y.growthPct - x.growthPct)) },
  );
  cache = { fetchedAt: now, comparedTo: prev ? prev.fetchedAt : null, sorts, players, details, history };
  fs.writeFileSync(FILE, JSON.stringify(cache));
  return cache;
}

const view = (c) => ({ fetchedAt: c.fetchedAt, comparedTo: c.comparedTo, sorts: c.sorts });
module.exports = { get, view, getJson };
