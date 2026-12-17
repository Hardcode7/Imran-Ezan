const { app, BrowserWindow, dialog, session, shell } = require("electron");
const path = require("node:path");
const { startWebServer } = require("./web-server.cjs");

const webRoot = path.resolve(__dirname, "www");
const portFile = path.join(app.getPath("userData"), "server-port");
const hasSingleInstanceLock = app.requestSingleInstanceLock();
if (!hasSingleInstanceLock) app.quit();

function configurePermissions() {
  const isLocalOrigin = (origin) => {
    try {
      const url = new URL(origin);
      return url.protocol === "http:" && url.hostname === "127.0.0.1";
    } catch {
      return false;
    }
  };

  session.defaultSession.setPermissionRequestHandler((webContents, permission, callback) => {
    callback(permission === "geolocation" && isLocalOrigin(webContents.getURL()));
  });
  session.defaultSession.setPermissionCheckHandler((_webContents, permission, origin) => {
    return permission === "geolocation" && isLocalOrigin(origin);
  });
}

async function createWindow(url) {
  const window = new BrowserWindow({
    width: 1100,
    height: 760,
    minWidth: 720,
    minHeight: 560,
    title: "İmran Ezan",
    icon: path.join(__dirname, "app.ico"),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
    },
  });

  window.webContents.setWindowOpenHandler(({ url: target }) => {
    if (target.startsWith("https://") || target.startsWith("http://")) {
      void shell.openExternal(target).catch((error) => {
        dialog.showErrorBox("Bağlantı açılamadı", error.message);
      });
    }
    return { action: "deny" };
  });
  window.webContents.on("will-navigate", (event, target) => {
    if (new URL(target).origin !== new URL(url).origin) event.preventDefault();
  });
  await window.loadURL(url);
}

let webServer;
app.whenReady().then(async () => {
  if (!hasSingleInstanceLock) return;
  try {
    configurePermissions();
    const started = await startWebServer(webRoot, portFile);
    webServer = started.server;
    await createWindow(started.url);
  } catch (error) {
    dialog.showErrorBox("İmran Ezan açılamadı", error.message);
    app.quit();
  }
});

app.on("before-quit", () => {
  webServer?.close();
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
