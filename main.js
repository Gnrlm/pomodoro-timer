const { app, BrowserWindow, ipcMain, Notification } = require('electron');
const path = require('path');

let mainWindow;
let timer = {
  timeLeft: 25 * 60,
  mode: 'focus',
  isRunning: false,
  interval: null,
  focusCount: 0,
  totalFocusTime: 0
};

const MODES = {
  focus: { time: 25 * 60, label: '专注', color: '#E54D4D' },
  shortBreak: { time: 5 * 60, label: '短休息', color: '#2ECC71' },
  longBreak: { time: 15 * 60, label: '长休息', color: '#3498DB' }
};

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 400,
    height: 520,
    frame: false,
    resizable: false,
    transparent: false,
    backgroundColor: '#1A1A2E',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  mainWindow.loadFile('index.html');

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function startTimer() {
  if (timer.interval) return;

  timer.isRunning = true;
  timer.interval = setInterval(() => {
    if (timer.timeLeft > 0) {
      timer.timeLeft--;
      timer.totalFocusTime++;
      updateDisplay();
    } else {
      stopTimer();
      notifyComplete();
    }
  }, 1000);
}

function stopTimer() {
  if (timer.interval) {
    clearInterval(timer.interval);
    timer.interval = null;
  }
  timer.isRunning = false;
}

function resetTimer() {
  stopTimer();
  timer.timeLeft = MODES[timer.mode].time;
  updateDisplay();
}

function skipToNext() {
  stopTimer();
  if (timer.mode === 'focus') {
    timer.focusCount++;
    if (timer.focusCount % 4 === 0) {
      timer.mode = 'longBreak';
    } else {
      timer.mode = 'shortBreak';
    }
  } else {
    timer.mode = 'focus';
  }
  timer.timeLeft = MODES[timer.mode].time;
  updateDisplay();
  sendToRenderer('mode-changed', { mode: timer.mode, label: MODES[timer.mode].label });
}

function notifyComplete() {
  if (Notification.isSupported()) {
    const notification = new Notification({
      title: '番茄钟',
      body: `${MODES[timer.mode].label}结束！${timer.mode === 'focus' ? '开始休息一下吧~' : '继续专注工作！'}`
    });
    notification.show();
  }

  if (timer.mode === 'focus') {
    timer.focusCount++;
  }

  sendToRenderer('notification-sent', {});
  skipToNext();
}

function updateDisplay() {
  const minutes = Math.floor(timer.timeLeft / 60);
  const seconds = timer.timeLeft % 60;
  const timeStr = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

  sendToRenderer('timer-update', {
    time: timeStr,
    seconds: timer.timeLeft,
    totalSeconds: MODES[timer.mode].time,
    isRunning: timer.isRunning,
    mode: timer.mode,
    focusCount: timer.focusCount
  });
}

function sendToRenderer(channel, data) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send(channel, data);
  }
}

ipcMain.on('window-control', (event, action) => {
  if (action === 'close') {
    app.quit();
  }
});

ipcMain.on('timer-control', (event, action) => {
  switch (action) {
    case 'start':
      if (!timer.isRunning) startTimer();
      break;
    case 'pause':
      if (timer.isRunning) stopTimer();
      break;
    case 'reset':
      resetTimer();
      break;
    case 'skip':
      skipToNext();
      break;
  }
  updateDisplay();
});

ipcMain.on('mode-select', (event, mode) => {
  stopTimer();
  timer.mode = mode;
  timer.timeLeft = MODES[mode].time;
  updateDisplay();
  sendToRenderer('mode-changed', { mode, label: MODES[mode].label });
});

ipcMain.handle('get-timer-data', () => {
  return {
    timeLeft: timer.timeLeft,
    mode: timer.mode,
    isRunning: timer.isRunning,
    focusCount: timer.focusCount,
    totalFocusTime: timer.totalFocusTime
  };
});

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});