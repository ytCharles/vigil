const { app, BrowserWindow, shell } = require('electron');
const path = require('path');
const { fork } = require('child_process');

let mainWindow;
let serverProcess;

function startServer() {
  const serverPath = path.join(__dirname, 'server.js');
  serverProcess = fork(serverPath, [], {
    silent: true,
    env: { ...process.env }
  });

  serverProcess.stdout.on('data', data => console.log('[server]', data.toString().trim()));
  serverProcess.stderr.on('data', data => console.error('[server error]', data.toString().trim()));

  serverProcess.on('exit', code => {
    console.log('[server] exited with code', code);
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    title: 'VIGIL — Conflict Intelligence Monitor',
    width: 1400,
    height: 900,
    minWidth: 900,
    minHeight: 600,
    show: false,
    backgroundColor: '#020408',
    titleBarStyle: 'default',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
    },
    icon: path.join(__dirname, 'icon.png'),
  });

  mainWindow.maximize();
  mainWindow.show();

  // Wait for server to start with retry logic
  function tryLoad(attempts) {
    const http = require('http');
    http.get('http://localhost:3000/conflict-news.html', () => {
      mainWindow.loadURL('http://localhost:3000/conflict-news.html');
    }).on('error', () => {
      if (attempts > 0) {
        setTimeout(() => tryLoad(attempts - 1), 1000);
      } else {
        mainWindow.loadURL('http://localhost:3000/conflict-news.html');
      }
    });
  }
  setTimeout(() => tryLoad(10), 2000);

  // Open external links in system browser, not Electron
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith('http://localhost:3000')) {
      event.preventDefault();
      shell.openExternal(url);
    }
  });

  mainWindow.on('closed', () => { mainWindow = null; });
}

app.whenReady().then(() => {
  startServer();
  createWindow();
});

app.on('window-all-closed', () => {
  if (serverProcess) serverProcess.kill();
  app.quit();
});

app.on('before-quit', () => {
  if (serverProcess) serverProcess.kill();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});
