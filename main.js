const { app, BrowserWindow, ipcMain, shell } = require('electron');
const path = require('path');
const crypto = require('crypto');

async function getJson(url, opt) {
  const r = await fetch(url, opt);
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.json();
}
const iconUrl = (ids) =>
  `https://thumbnails.roblox.com/v1/games/icons?universeIds=${ids}&returnPolicy=PlaceHolder&size=150x150&format=Png&isCircular=false`;

// Roblox renders thumbnails lazily, so retry a few times until the image is ready
async function thumb(url) {
  for (let i = 0; i < 4; i++) {
    const t = await getJson(url);
    const d = t.data && t.data[0];
    if (d && d.imageUrl) return d.imageUrl;
    await new Promise((r) => setTimeout(r, 600));
  }
  return null;
}

// username -> id, display name, headshot, full-body avatar (with everything worn)
ipcMain.handle('roblox:lookup', async (_e, name) => {
  try {
    const j = await getJson('https://users.roblox.com/v1/usernames/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ usernames: [String(name).slice(0, 40)], excludeBannedUsers: false }),
    });
    const u = j.data && j.data[0];
    if (!u) return null;
    const [imageUrl, bodyUrl] = await Promise.all([
      thumb(`https://thumbnails.roblox.com/v1/users/avatar-headshot?userIds=${u.id}&size=150x150&format=Png&isCircular=false`).catch(() => null),
      thumb(`https://thumbnails.roblox.com/v1/users/avatar?userIds=${u.id}&size=420x420&format=Png&isCircular=false`).catch(() => null),
    ]);
    return { id: u.id, name: u.name, displayName: u.displayName, imageUrl, bodyUrl };
  } catch (e) {
    return null;
  }
});

// search any Roblox game by name
ipcMain.handle('roblox:search', async (_e, q) => {
  q = String(q).slice(0, 60);
  let items = [];
  try {
    const j = await getJson(`https://apis.roblox.com/search-api/omni-search?searchQuery=${encodeURIComponent(q)}&sessionId=${crypto.randomUUID()}&pageType=all`);
    (j.searchResults || []).forEach((g) => {
      if (g.contentGroupType === 'Game') (g.contents || []).forEach((c) => items.push({ universeId: c.universeId, name: c.name, placeId: c.rootPlaceId }));
    });
  } catch (e) { /* try the older endpoint below */ }
  if (!items.length) {
    try {
      const j = await getJson(`https://games.roblox.com/v1/games/list?keyword=${encodeURIComponent(q)}&startRows=0&maxRows=40`);
      (j.games || []).forEach((c) => items.push({ universeId: c.universeId, name: c.name, placeId: c.placeId }));
    } catch (e) { return null; }
  }
  items = items.filter((x) => x.universeId && x.placeId).slice(0, 36);
  if (!items.length) return [];
  const icons = {};
  try {
    const t = await getJson(iconUrl(items.map((x) => x.universeId).join(',')));
    (t.data || []).forEach((d) => { icons[d.targetId] = d.imageUrl; });
  } catch (e) { /* icons are optional */ }
  return items.map((x) => ({ name: x.name, placeId: x.placeId, icon: icons[x.universeId] || null }));
});

// ownership check: is the code in the user's profile About text?
ipcMain.handle('roblox:verify', async (_e, id, code) => {
  try {
    const u = await getJson(`https://users.roblox.com/v1/users/${Number(id)}`);
    return typeof u.description === 'string' && u.description.includes(String(code));
  } catch (e) {
    return false;
  }
});

// games made by the official Roblox group (id 1200769), with icons
ipcMain.handle('roblox:games', async () => {
  try {
    const g = await getJson('https://games.roblox.com/v2/groups/1200769/games?limit=50&sortOrder=Asc');
    const list = (g.data || []).map((x) => ({ universeId: x.id, name: x.name, placeId: x.rootPlace && x.rootPlace.id })).filter((x) => x.placeId);
    if (!list.length) return [];
    const t = await getJson(iconUrl(list.map((x) => x.universeId).join(',')));
    const icons = {};
    (t.data || []).forEach((d) => { icons[d.targetId] = d.imageUrl; });
    return list.map((x) => ({ name: x.name, placeId: x.placeId, icon: icons[x.universeId] || null }));
  } catch (e) {
    return null;
  }
});

// name + icon for one place id
ipcMain.handle('roblox:place', async (_e, placeId) => {
  try {
    const u = await getJson(`https://apis.roblox.com/universes/v1/places/${Number(placeId)}/universe`);
    const g = await getJson(`https://games.roblox.com/v1/games?universeIds=${u.universeId}`);
    const t = await getJson(iconUrl(u.universeId));
    return { name: g.data && g.data[0] && g.data[0].name, icon: t.data && t.data[0] && t.data[0].imageUrl };
  } catch (e) {
    return null;
  }
});

ipcMain.on('game:play', (_e, placeId) => {
  const id = Number(placeId);
  if (id > 0) shell.openExternal(`roblox://experiences/start?placeId=${id}`);
});

function createWindow() {
  const win = new BrowserWindow({
    width: 916,
    height: 605,
    frame: false,
    transparent: true,
    resizable: false,
    hasShadow: false,
    backgroundColor: '#00000000',
    title: 'Aurora',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
    },
  });
  win.loadFile('index.html', { query: { app: '1' } });
  ipcMain.on('win:close', () => win.close());
  ipcMain.on('win:minimize', () => win.minimize());
}

app.whenReady().then(createWindow);
app.on('window-all-closed', () => app.quit());
