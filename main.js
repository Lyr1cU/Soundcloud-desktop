const { app, BrowserWindow, shell, session, Menu, Tray } = require('electron');
const path = require('path');
const fs = require('fs');

const APP_USER_MODEL_ID = 'com.local.soundcloud.desktop';
const APP_DISPLAY_NAME = 'SoundCloud';

app.setName(APP_DISPLAY_NAME);

if (process.platform === 'win32') {
  app.setAppUserModelId(APP_USER_MODEL_ID);
}

app.commandLine.appendSwitch(
  'disable-features',
  'OverlayScrollbar,WindowsFluentOverlayScrollbar',
);

function isSoundCloudUrl(urlString) {
  try {
    const { hostname, protocol } = new URL(urlString);
    if (protocol !== 'http:' && protocol !== 'https:') {
      return false;
    }
    return hostname === 'soundcloud.com' || hostname.endsWith('.soundcloud.com');
  } catch {
    return false;
  }
}

function isGoogleHost(hostname) {
  return hostname === 'google.com' || hostname.endsWith('.google.com');
}

function isFacebookHost(hostname) {
  return (
    hostname === 'facebook.com'
    || hostname.endsWith('.facebook.com')
    || hostname.endsWith('.fbcdn.net')
  );
}

function isAppleAuthHost(hostname) {
  return hostname === 'apple.com' || hostname.endsWith('.apple.com');
}

function staysInApp(urlString) {
  try {
    const { hostname, protocol } = new URL(urlString);
    if (protocol === 'about:' || protocol === 'data:' || protocol === 'blob:') {
      return true;
    }
    if (protocol !== 'http:' && protocol !== 'https:') {
      return false;
    }
    return (
      isSoundCloudUrl(urlString)
      || isGoogleHost(hostname)
      || isFacebookHost(hostname)
      || isAppleAuthHost(hostname)
    );
  } catch {
    return false;
  }
}

function safeOpenExternal(url) {
  try {
    const u = new URL(url);
    if (u.protocol === 'about:' || u.protocol === 'data:' || u.protocol === 'blob:') {
      return;
    }
    if (u.protocol !== 'http:' && u.protocol !== 'https:') {
      return;
    }
    shell.openExternal(url);
  } catch {
    // ignore
  }
}

const APP_WINDOW_TITLE = APP_DISPLAY_NAME;

let mainWindow = null;
let tray = null;

function showMainWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) {
    createWindow();
    return;
  }
  if (process.platform === 'win32') {
    mainWindow.setSkipTaskbar(false);
  }
  if (mainWindow.isMinimized()) {
    mainWindow.restore();
  }
  mainWindow.show();
  mainWindow.focus();
}

function createTray() {
  const iconPath = resolveWindowIconPath();
  if (!iconPath || tray) {
    return;
  }
  tray = new Tray(iconPath);
  tray.setToolTip(APP_DISPLAY_NAME);
  tray.setContextMenu(
    Menu.buildFromTemplate([
      {
        label: `Open ${APP_DISPLAY_NAME}`,
        click: () => showMainWindow(),
      },
      { type: 'separator' },
      {
        label: 'Quit',
        click: () => app.quit(),
      },
    ]),
  );
  tray.on('click', () => {
    showMainWindow();
  });
}

function attachMinimizeToTray(win) {
  if (process.platform === 'darwin' || !tray) {
    return;
  }
  win.on('minimize', () => {
    if (process.platform === 'win32') {
      win.setSkipTaskbar(true);
    }
    win.hide();
  });
  win.on('show', () => {
    if (process.platform === 'win32') {
      win.setSkipTaskbar(false);
    }
  });
}

const SCROLLBAR_CSS = `
html, body, * {
  scrollbar-width: thin !important;
  scrollbar-color: #ff5500 #0d0d0d !important;
}
::-webkit-scrollbar {
  width: 10px !important;
  height: 10px !important;
}
::-webkit-scrollbar-track {
  background: #0d0d0d !important;
}
::-webkit-scrollbar-thumb {
  background-color: #ff5500 !important;
  border-radius: 6px !important;
  border: 2px solid #0d0d0d !important;
}
::-webkit-scrollbar-thumb:hover {
  background-color: #ff7744 !important;
}
::-webkit-scrollbar-corner {
  background: #0d0d0d !important;
}
`.trim();

function applyChromeUserAgent() {
  const chrome = process.versions.chrome;
  const userAgent = `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${chrome} Safari/537.36`;
  session.defaultSession.setUserAgent(userAgent);
}

function resolveWindowIconPath() {
  if (app.isPackaged) {
    const packed = path.join(process.resourcesPath, 'app.ico');
    if (fs.existsSync(packed)) {
      return packed;
    }
    return null;
  }
  const devCandidates = [
    path.join(__dirname, 'installer-resources', 'icon.ico'),
    path.join(__dirname, 'build', 'icon.ico'),
  ];
  for (const p of devCandidates) {
    if (fs.existsSync(p)) {
      return p;
    }
  }
  return null;
}

function maybeInjectScrollbarCss(webContents) {
  try {
    const url = webContents.getURL();
    if (!url || url.startsWith('about:') || url.startsWith('chrome-error:')) {
      return;
    }
    if (!isSoundCloudUrl(url)) {
      return;
    }
    void webContents.insertCSS(SCROLLBAR_CSS, { cssOrigin: 'user' });
  } catch {
    // ignore
  }
}

function scheduleScrollbarReinject(webContents) {
  maybeInjectScrollbarCss(webContents);
  setTimeout(() => maybeInjectScrollbarCss(webContents), 800);
  setTimeout(() => maybeInjectScrollbarCss(webContents), 2500);
}

function attachWebContentsHandlers(webContents) {
  webContents.on('dom-ready', () => {
    maybeInjectScrollbarCss(webContents);
  });

  webContents.on('did-finish-load', () => {
    scheduleScrollbarReinject(webContents);
  });

  webContents.on('did-navigate-in-page', () => {
    maybeInjectScrollbarCss(webContents);
  });

  webContents.setWindowOpenHandler(({ url }) => {
    try {
      const parsed = new URL(url);
      if (
        parsed.protocol === 'about:'
        || parsed.protocol === 'data:'
        || parsed.protocol === 'blob:'
      ) {
        return { action: 'allow' };
      }
      if (!staysInApp(url)) {
        setImmediate(() => {
          safeOpenExternal(url);
        });
        return { action: 'deny' };
      }
      return { action: 'allow' };
    } catch {
      return { action: 'deny' };
    }
  });

  webContents.on('will-navigate', (event, url) => {
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        return;
      }
      if (!staysInApp(url)) {
        event.preventDefault();
        safeOpenExternal(url);
      }
    } catch {
      // ignore invalid URLs
    }
  });
}

function createWindow() {
  const iconPath = resolveWindowIconPath();
  const win = new BrowserWindow({
    title: APP_WINDOW_TITLE,
    width: 1280,
    height: 800,
    ...(iconPath ? { icon: iconPath } : {}),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow = win;
  attachMinimizeToTray(win);

  win.webContents.on('page-title-updated', (event) => {
    event.preventDefault();
    win.setTitle(APP_WINDOW_TITLE);
  });

  win.loadURL('https://soundcloud.com');
}

app.on('web-contents-created', (_event, webContents) => {
  attachWebContentsHandlers(webContents);
});

app.whenReady().then(() => {
  if (process.platform !== 'darwin') {
    Menu.setApplicationMenu(null);
  }
  applyChromeUserAgent();
  createTray();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    } else {
      showMainWindow();
    }
  });
});

app.on('before-quit', () => {
  if (tray) {
    tray.destroy();
    tray = null;
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
