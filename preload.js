const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('aurora', {
  close: () => ipcRenderer.send('win:close'),
  minimize: () => ipcRenderer.send('win:minimize'),
  roblox: (name) => ipcRenderer.invoke('roblox:lookup', name),
  search: (q) => ipcRenderer.invoke('roblox:search', q),
  verify: (id, code) => ipcRenderer.invoke('roblox:verify', id, code),
  games: () => ipcRenderer.invoke('roblox:games'),
  place: (placeId) => ipcRenderer.invoke('roblox:place', placeId),
  play: (placeId) => ipcRenderer.send('game:play', placeId),
});
