const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('pip', {
  get: () => ipcRenderer.invoke('ui:get'),
  do: (cmd, arg) => ipcRenderer.send('ui:do', cmd, arg),
  setKeys: keys => ipcRenderer.invoke('ui:keys', keys),
  onState: fn => ipcRenderer.on('ui:state', (_e, s) => fn(s)),
});
