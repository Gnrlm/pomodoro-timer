const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  windowControl: (action) => ipcRenderer.send('window-control', action),
  timerControl: (action) => ipcRenderer.send('timer-control', action),
  modeSelect: (mode) => ipcRenderer.send('mode-select', mode),
  getTimerData: () => ipcRenderer.invoke('get-timer-data'),

  onTimerUpdate: (callback) => {
    ipcRenderer.on('timer-update', (event, data) => callback(data));
  },
  onModeChanged: (callback) => {
    ipcRenderer.on('mode-changed', (event, data) => callback(data));
  },
  onNotificationSent: (callback) => {
    ipcRenderer.on('notification-sent', (event, data) => callback(data));
  }
});