const { app, BrowserWindow, session } = require('electron');
const http = require('http');
const fs = require('fs');
const path = require('path');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.wasm': 'application/wasm',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

function getWebRoot() {
  // En paquete compilado (AppImage/deb/exe) está en ./web; en desarrollo está en ../frontend/dist
  const packagedPath = path.join(__dirname, 'web');
  if (fs.existsSync(packagedPath)) {
    return packagedPath;
  }
  return path.join(__dirname, '..', 'frontend', 'dist');
}

function startLocalServer(webRoot, settingsFile) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
      const pathname = decodeURIComponent(reqUrl.pathname);

      // API local de ajustes (equivalente al backend Rust para persistir configuración en la app)
      if (pathname === '/api/health') {
        res.writeHead(200, { 'Content-Type': 'text/plain' });
        res.end('ok');
        return;
      }

      if (pathname === '/api/settings') {
        if (req.method === 'GET') {
          if (fs.existsSync(settingsFile)) {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            fs.createReadStream(settingsFile).pipe(res);
          } else {
            res.writeHead(404);
            res.end();
          }
          return;
        }
        if (req.method === 'PUT') {
          let body = '';
          req.on('data', (chunk) => {
            body += chunk;
          });
          req.on('end', () => {
            try {
              JSON.parse(body);
              fs.mkdirSync(path.dirname(settingsFile), { recursive: true });
              fs.writeFileSync(settingsFile, body, 'utf8');
              res.writeHead(200, { 'Content-Type': 'application/json' });
              res.end(body);
            } catch {
              res.writeHead(400);
              res.end('invalid json');
            }
          });
          return;
        }
      }

      // Archivos estáticos de frontend/dist (incluyendo synth.wasm y synth-worklet.js)
      let filePath = path.join(webRoot, pathname === '/' ? 'index.html' : pathname);
      if (!filePath.startsWith(webRoot) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        filePath = path.join(webRoot, 'index.html');
      }

      const ext = path.extname(filePath).toLowerCase();
      const contentType = MIME_TYPES[ext] || 'application/octet-stream';
      res.writeHead(200, { 'Content-Type': contentType });
      fs.createReadStream(filePath).pipe(res);
    });

    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, port: addr.port });
    });
  });
}

let mainWindow = null;
let localServer = null;

async function createWindow() {
  const webRoot = getWebRoot();
  const settingsFile = path.join(app.getPath('userData'), 'settings.json');
  const { server, port } = await startLocalServer(webRoot, settingsFile);
  localServer = server;

  // Permitir acceso a cámara y audio dentro de la app de escritorio
  session.defaultSession.setPermissionRequestHandler((_wc, permission, callback) => {
    if (permission === 'media' || permission === 'mediaKeySystem') {
      callback(true);
    } else {
      callback(false);
    }
  });

  mainWindow = new BrowserWindow({
    width: 1200,
    height: 760,
    minWidth: 420,
    minHeight: 600,
    title: 'NaoNao',
    backgroundColor: '#050810',
    autoHideMenuBar: true,
    icon: path.join(webRoot, 'icon-512.png'),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  await mainWindow.loadURL(`http://127.0.0.1:${port}`);

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (localServer) {
    localServer.close();
    localServer = null;
  }
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (mainWindow === null) {
    void createWindow();
  }
});
