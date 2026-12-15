const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('aurora', {
  close: () => ipcRenderer.send('win:close'),
  roblox: (name) => ipcRenderer.invoke('roblox:lookup', name),
  minimize: () => ipcRenderer.send('win:minimize'),
});
