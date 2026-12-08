const { app, BrowserWindow, Menu, protocol, session, shell } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const { MsEdgeTTS, OUTPUT_FORMAT } = require('msedge-tts');

const DIST_DIR = path.join(__dirname, '..', 'dist');
const ICON_PATH = path.join(__dirname, '..', 'build', 'icon.png');

app.setAppUserModelId('com.musabiqbal.system');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

// Ensure single instance so localStorage writes stay consistent
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
}

// Register app:// as a secure standard origin for permanent localStorage & Web Crypto
protocol.registerSchemesAsPrivileged([
  {
    scheme: 'app',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
      stream: true,
    },
  },
]);

async function handleTtsRequest(request) {
  if (request.method !== 'POST') {
    return new Response('Method Not Allowed', { status: 405 });
  }
  try {
    const body = await request.json();
    const text = String(body?.text ?? '').trim();
    if (!text) {
      return new Response('Missing text', { status: 400 });
    }

    const voice = body?.voice || 'en-US-AndrewMultilingualNeural';
    const ratePct = Math.round(((Number(body?.rate ?? 1)) - 1) * 100);
    const rateStr = `${ratePct >= 0 ? '+' : ''}${ratePct}%`;
    const pitchHz = Math.round(((Number(body?.pitch ?? 1)) - 1) * 35);
    const pitchStr = `${pitchHz >= 0 ? '+' : ''}${pitchHz}Hz`;

    const tts = new MsEdgeTTS();
    await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
    const { audioStream } = tts.toStream(text, {
      rate: rateStr,
      pitch: pitchStr,
    });

    const audioChunks = [];
    await new Promise((resolve, reject) => {
      audioStream.on('data', (d) => audioChunks.push(d));
      audioStream.on('end', () => resolve());
      audioStream.on('error', (err) => reject(err));
    });

    const mp3Buffer = Buffer.concat(audioChunks);
    tts.close();

    return new Response(mp3Buffer, {
      status: 200,
      headers: {
        'Content-Type': 'audio/mpeg',
        'Content-Length': String(mp3Buffer.length),
      },
    });
  } catch (err) {
    return new Response(err instanceof Error ? err.message : 'TTS error', { status: 500 });
  }
}

async function handleOllamaProxy(request, url) {
  const targetPath = url.pathname.replace(/^\/api\/ollama/, '') || '/';
  const targetUrl = `http://127.0.0.1:11434${targetPath}${url.search}`;
  const headers = new Headers();
  request.headers.forEach((value, key) => {
    const lower = key.toLowerCase();
    if (lower !== 'host' && lower !== 'origin' && lower !== 'content-length') {
      headers.set(key, value);
    }
  });

  const init = {
    method: request.method,
    headers,
    signal: request.signal,
  };
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    init.body = await request.arrayBuffer();
  }

  try {
    return await fetch(targetUrl, init);
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Ollama unreachable' }),
      {
        status: 502,
        headers: { 'Content-Type': 'application/json' },
      },
    );
  }
}

async function handleStaticAsset(url) {
  let reqPath = decodeURIComponent(url.pathname || '/');
  if (reqPath === '/') reqPath = '/index.html';

  const safeRelative = reqPath.replace(/^\/+/, '');
  let targetFile = path.resolve(DIST_DIR, safeRelative);

  if (!targetFile.startsWith(path.resolve(DIST_DIR)) || !fs.existsSync(targetFile) || fs.statSync(targetFile).isDirectory()) {
    targetFile = path.join(DIST_DIR, 'index.html');
  }

  const ext = path.extname(targetFile).toLowerCase();
  const mime = MIME_TYPES[ext] || 'application/octet-stream';
  const data = await fs.promises.readFile(targetFile);
  return new Response(data, {
    status: 200,
    headers: { 'Content-Type': mime },
  });
}

let mainWindow = null;

function createMainWindow() {
  Menu.setApplicationMenu(null);

  mainWindow = new BrowserWindow({
    width: 1280,
    height: 840,
    minWidth: 920,
    minHeight: 640,
    title: 'SYSTEM — Personal OS',
    backgroundColor: '#FAF5EA',
    icon: fs.existsSync(ICON_PATH) ? ICON_PATH : undefined,
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http://') || url.startsWith('https://')) {
      void shell.openExternal(url);
      return { action: 'deny' };
    }
    return { action: 'allow' };
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  void mainWindow.loadURL('app://system.local/index.html');
}

app.on('second-instance', () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  }
});

app.whenReady().then(() => {
  // Allow desktop notifications and microphone/audio seamlessly for app://system.local
  session.defaultSession.setPermissionRequestHandler((_wc, permission, callback) => {
    callback(
      permission === 'notifications' ||
        permission === 'media' ||
        permission === 'mediaKeySystem',
    );
  });

  // Supply a clean HTTPS referer for embedded YouTube players in Focus Audio Studio
  session.defaultSession.webRequest.onBeforeSendHeaders(
    { urls: ['https://*.youtube.com/*', 'https://*.youtube-nocookie.com/*'] },
    (details, callback) => {
      details.requestHeaders.Referer = 'https://system.local/';
      callback({ requestHeaders: details.requestHeaders });
    },
  );

  protocol.handle('app', async (request) => {
    const url = new URL(request.url);
    if (url.pathname === '/api/tts') {
      return handleTtsRequest(request);
    }
    if (url.pathname.startsWith('/api/ollama')) {
      return handleOllamaProxy(request, url);
    }
    return handleStaticAsset(url);
  });

  createMainWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
