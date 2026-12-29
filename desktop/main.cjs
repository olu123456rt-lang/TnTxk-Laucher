const { app, BrowserWindow, shell, dialog } = require('electron');
const { spawn } = require('child_process');
const http = require('http');
const net = require('net');
const path = require('path');
const fs = require('fs');

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
  process.exit(0);
}

let mainWindow = null;
let splashWindow = null;
let serverProcess = null;
let serverPort = 41937;

function findFreePort(preferred = 41937) {
  return new Promise((resolve) => {
    const tester = net.createServer();
    tester.once('error', () => {
      const fallback = net.createServer();
      fallback.listen(0, '127.0.0.1', () => {
        const addr = fallback.address();
        const port = typeof addr === 'object' && addr ? addr.port : 41938;
        fallback.close(() => resolve(port));
      });
    });
    tester.once('listening', () => {
      tester.close(() => resolve(preferred));
    });
    tester.listen(preferred, '127.0.0.1');
  });
}

function waitForServer(url, timeoutMs = 25000) {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const attempt = () => {
      const req = http.get(url, (res) => {
        res.resume();
        if (res.statusCode && res.statusCode < 500) {
          resolve();
        } else if (Date.now() - start > timeoutMs) {
          reject(new Error(`Servidor respondeu HTTP ${res.statusCode}`));
        } else {
          setTimeout(attempt, 250);
        }
      });
      req.on('error', () => {
        if (Date.now() - start > timeoutMs) {
          reject(new Error('Tempo esgotado iniciando o motor interno do TnTxk Launcher.'));
        } else {
          setTimeout(attempt, 250);
        }
      });
      req.end();
    };
    attempt();
  });
}

function getIconPath() {
  const candidates = [
    path.join(app.getAppPath(), 'public', 'tntxk-logo.ico'),
    path.join(process.resourcesPath || '', 'public', 'tntxk-logo.ico'),
    path.join(__dirname, 'tntxk-logo.ico'),
  ];
  return candidates.find((p) => p && fs.existsSync(p));
}

function createSplashWindow() {
  const splash = new BrowserWindow({
    width: 420,
    height: 260,
    frame: false,
    transparent: false,
    backgroundColor: '#09120f',
    resizable: false,
    alwaysOnTop: true,
    center: true,
    icon: getIconPath(),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  const html = `<!doctype html>
  <html lang="pt-BR">
  <head>
    <meta charset="utf-8" />
    <style>
      * { box-sizing: border-box; margin: 0; padding: 0; }
      body {
        height: 100vh; display: flex; flex-direction: column;
        align-items: center; justify-content: center; gap: 14px;
        background: radial-gradient(circle at top, #2c1215, #09120f 65%);
        color: #f8fafc; font-family: "Segoe UI", system-ui, sans-serif;
        border: 1px solid rgba(245, 185, 66, 0.35);
      }
      .badge {
        width: 64px; height: 64px; border-radius: 16px;
        background: linear-gradient(180deg, #ef4444, #991b1b);
        display: flex; align-items: center; justify-content: center;
        font-weight: 900; font-size: 20px; letter-spacing: 0.5px;
        border: 2px solid rgba(254, 240, 138, 0.65);
        box-shadow: 0 10px 28px rgba(220, 38, 38, 0.4);
      }
      h1 { font-size: 19px; font-weight: 800; letter-spacing: 0.3px; }
      p { font-size: 12px; color: #a7f3d0; }
      .bar {
        width: 210px; height: 5px; border-radius: 99px;
        background: rgba(255,255,255,0.12); overflow: hidden; margin-top: 6px;
      }
      .fill {
        width: 45%; height: 100%; border-radius: 99px;
        background: linear-gradient(90deg, #ef4444, #f59e0b, #10b981);
        animation: slide 1.1s ease-in-out infinite;
      }
      @keyframes slide {
        0% { transform: translateX(-100%); }
        100% { transform: translateX(240%); }
      }
    </style>
  </head>
  <body>
    <div class="badge">TNT</div>
    <h1>TnTxk Launcher</h1>
    <p>Iniciando aplicativo e motor Minecraft...</p>
    <div class="bar"><div class="fill"></div></div>
  </body>
  </html>`;

  splash.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
  return splash;
}

function startEmbeddedServer(port) {
  const resourcesBase = app.isPackaged ? process.resourcesPath : path.resolve(__dirname, '..');
  const serverEntry = path.join(resourcesBase, 'app-server', 'server.mjs');
  const distDir = path.join(resourcesBase, 'app-dist');

  const env = {
    ...process.env,
    ELECTRON_RUN_AS_NODE: '1',
    NODE_ENV: 'production',
    HOST: '127.0.0.1',
    PORT: String(port),
    TNTXK_DIST_DIR: distDir,
    TNTXK_DESKTOP: '1',
  };

  serverProcess = spawn(process.execPath, [serverEntry], {
    cwd: resourcesBase,
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  });

  serverProcess.stdout.on('data', (chunk) => {
    process.stdout.write(`[tntxk-server] ${chunk}`);
  });
  serverProcess.stderr.on('data', (chunk) => {
    process.stderr.write(`[tntxk-server] ${chunk}`);
  });
}

function createMainWindow(port) {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 960,
    minHeight: 620,
    show: false,
    title: 'TnTxk Launcher',
    backgroundColor: '#09120f',
    autoHideMenuBar: true,
    icon: getIconPath(),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http://') || url.startsWith('https://')) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  win.loadURL(`http://127.0.0.1:${port}/`);
  win.once('ready-to-show', () => {
    if (splashWindow && !splashWindow.isDestroyed()) {
      splashWindow.close();
      splashWindow = null;
    }
    win.show();
  });

  win.on('closed', () => {
    mainWindow = null;
  });

  return win;
}

app.on('second-instance', () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  }
});

app.whenReady().then(async () => {
  try {
    splashWindow = createSplashWindow();
    serverPort = await findFreePort(41937);
    startEmbeddedServer(serverPort);
    await waitForServer(`http://127.0.0.1:${serverPort}/api/app/version`, 25000);
    mainWindow = createMainWindow(serverPort);
  } catch (err) {
    if (splashWindow && !splashWindow.isDestroyed()) splashWindow.close();
    dialog.showErrorBox(
      'TnTxk Launcher',
      `Não foi possível iniciar o launcher:\n${err && err.message ? err.message : String(err)}`
    );
    app.quit();
  }
});

app.on('window-all-closed', () => {
  app.quit();
});

app.on('before-quit', () => {
  if (serverProcess && !serverProcess.killed) {
    try {
      serverProcess.kill();
    } catch {
      // ignore
    }
    serverProcess = null;
  }
});
