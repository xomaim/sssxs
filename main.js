const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');

ipcMain.handle('roblox:lookup', async (_e, name) => {
  try {
    const r = await fetch('https://users.roblox.com/v1/usernames/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ usernames: [String(name).slice(0, 40)], excludeBannedUsers: false }),
    });
    const j = await r.json();
    const u = j.data && j.data[0];
    if (!u) return null;
    const t = await (await fetch(`https://thumbnails.roblox.com/v1/users/avatar-headshot?userIds=${u.id}&size=150x150&format=Png&isCircular=false`)).json();
    return { id: u.id, name: u.name, imageUrl: (t.data && t.data[0] && t.data[0].imageUrl) || null };
  } catch (e) {
    return null;
  }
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
