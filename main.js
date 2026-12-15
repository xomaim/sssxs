const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');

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
