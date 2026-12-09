// Small bridge for LIVE game windows: fullscreen toggle + close.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('c1game', {
  toggleFullscreen: () => ipcRenderer.send('gamewin:fullscreen'),
  close: () => ipcRenderer.send('gamewin:close'),
});
