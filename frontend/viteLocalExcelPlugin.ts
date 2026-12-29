import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Plugin } from 'vite';

const ALLOWED_EXTS = new Set(['.xlsx', '.xls', '.csv']);
const MAX_UPLOAD_BYTES = 50 * 1024 * 1024; // 50 MB

interface ActiveMeta {
  activeFile: string;
}

interface LocalExcelStatus {
  available: true;
  dataDir: string;
  activeFile: string | null;
  fullPath: string | null;
  exists: boolean;
  mtimeMs: number | null;
  size: number | null;
  files: string[];
}

function isIgnoredFile(name: string): boolean {
  if (!name) return true;
  const base = path.basename(name);
  if (base.startsWith('~$') || base.startsWith('.') || base.endsWith('.tmp')) return true;
  return !ALLOWED_EXTS.has(path.extname(base).toLowerCase());
}

function sanitizeFileName(raw: string): string | null {
  const decoded = (() => {
    try {
      return decodeURIComponent(raw);
    } catch {
      return raw;
    }
  })();
  const base = path.basename(decoded).replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').trim();
  if (!base || base.startsWith('~$') || base.startsWith('.')) return null;
  const ext = path.extname(base).toLowerCase();
  if (!ALLOWED_EXTS.has(ext)) return null;
  return base;
}

function resolveInsideDataDir(dataDir: string, fileName: string): string | null {
  const safe = sanitizeFileName(fileName);
  if (!safe) return null;
  const full = path.resolve(dataDir, safe);
  const rel = path.relative(dataDir, full);
  if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) return null;
  return full;
}

function ensureDataDir(dataDir: string): void {
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
}

function listExcelFiles(dataDir: string): string[] {
  ensureDataDir(dataDir);
  try {
    return fs
      .readdirSync(dataDir)
      .filter((f) => !isIgnoredFile(f))
      .map((f) => {
        try {
          const st = fs.statSync(path.join(dataDir, f));
          return st.isFile() ? { name: f, mtimeMs: st.mtimeMs } : null;
        } catch {
          return null;
        }
      })
      .filter((x): x is { name: string; mtimeMs: number } => x !== null)
      .sort((a, b) => b.mtimeMs - a.mtimeMs)
      .map((x) => x.name);
  } catch {
    return [];
  }
}

function readActiveMeta(metaFile: string): string | null {
  try {
    if (!fs.existsSync(metaFile)) return null;
    const parsed = JSON.parse(fs.readFileSync(metaFile, 'utf-8')) as Partial<ActiveMeta>;
    return typeof parsed.activeFile === 'string' ? sanitizeFileName(parsed.activeFile) : null;
  } catch {
    return null;
  }
}

function writeActiveMeta(metaFile: string, activeFile: string): void {
  const parent = path.dirname(metaFile);
  if (!fs.existsSync(parent)) {
    fs.mkdirSync(parent, { recursive: true });
  }
  const tmpPath = path.join(parent, `.local-excel-state.${Date.now()}.tmp`);
  fs.writeFileSync(tmpPath, JSON.stringify({ activeFile }, null, 2), 'utf-8');
  fs.renameSync(tmpPath, metaFile);
}

function getStatus(dataDir: string, metaFile: string): LocalExcelStatus {
  ensureDataDir(dataDir);
  const files = listExcelFiles(dataDir);
  let activeFile = readActiveMeta(metaFile);
  if (activeFile && !files.includes(activeFile)) {
    activeFile = null;
  }
  if (!activeFile && files.length > 0) {
    activeFile = files[0];
  }
  const fullPath = activeFile ? resolveInsideDataDir(dataDir, activeFile) : null;
  let exists = false;
  let mtimeMs: number | null = null;
  let size: number | null = null;
  if (fullPath) {
    try {
      const st = fs.statSync(fullPath);
      if (st.isFile()) {
        exists = true;
        mtimeMs = Math.floor(st.mtimeMs);
        size = st.size;
      }
    } catch {
      exists = false;
    }
  }
  return {
    available: true,
    dataDir,
    activeFile,
    fullPath,
    exists,
    mtimeMs,
    size,
    files,
  };
}

function sendJson(res: ServerResponse, statusCode: number, body: unknown): void {
  const payload = JSON.stringify(body);
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(payload);
}

function readRawBody(req: IncomingMessage, maxBytes: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    req.on('data', (chunk: Buffer) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error(`El archivo excede el límite de ${Math.round(maxBytes / (1024 * 1024))} MB.`));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

async function readFileWithRetry(filePath: string, retries = 6): Promise<{ buf: Buffer; stat: fs.Stats }> {
  let lastErr: unknown;
  for (let i = 0; i < retries; i++) {
    try {
      const stat = fs.statSync(filePath);
      const buf = fs.readFileSync(filePath);
      return { buf, stat };
    } catch (err) {
      lastErr = err;
      const code = (err as NodeJS.ErrnoException)?.code;
      if (code !== 'EBUSY' && code !== 'EPERM' && code !== 'ENOENT' && code !== 'EACCES') {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 150 * (i + 1)));
    }
  }
  throw lastErr;
}

function openInOsExplorer(targetDir: string, highlightFile: string | null): void {
  if (process.platform === 'win32') {
    if (highlightFile && fs.existsSync(highlightFile)) {
      const child = spawn('explorer.exe', [`/select,${highlightFile}`], {
        detached: true,
        stdio: 'ignore',
      });
      child.unref();
    } else {
      const child = spawn('explorer.exe', [targetDir], {
        detached: true,
        stdio: 'ignore',
      });
      child.unref();
    }
  } else if (process.platform === 'darwin') {
    const args = highlightFile && fs.existsSync(highlightFile) ? ['-R', highlightFile] : [targetDir];
    const child = spawn('open', args, { detached: true, stdio: 'ignore' });
    child.unref();
  } else {
    const child = spawn('xdg-open', [targetDir], { detached: true, stdio: 'ignore' });
    child.unref();
  }
}

function openFileInDefaultApp(filePath: string): void {
  if (process.platform === 'win32') {
    // cmd start "" "<path>" safely handles spaces and opens the file in Excel
    const child = spawn('cmd.exe', ['/c', 'start', '""', filePath], {
      detached: true,
      stdio: 'ignore',
      windowsVerbatimArguments: true,
    });
    child.unref();
  } else if (process.platform === 'darwin') {
    const child = spawn('open', [filePath], { detached: true, stdio: 'ignore' });
    child.unref();
  } else {
    const child = spawn('xdg-open', [filePath], { detached: true, stdio: 'ignore' });
    child.unref();
  }
}

export function localExcelPlugin(dataDir: string, metaFile: string): Plugin {
  const attachMiddleware = (server: {
    middlewares: { use: (fn: (req: IncomingMessage, res: ServerResponse, next: () => void) => void) => void };
    httpServer?: { on: (event: string, cb: () => void) => void } | null;
  }) => {
    ensureDataDir(dataDir);

    const clients = new Set<ServerResponse>();
    let lastSignature = '';
    let debounceTimer: NodeJS.Timeout | null = null;
    let watcher: fs.FSWatcher | null = null;

    const getSignature = (st: LocalExcelStatus): string =>
      `${st.activeFile ?? ''}|${st.mtimeMs ?? ''}|${st.size ?? ''}|${st.exists ? '1' : '0'}`;

    lastSignature = getSignature(getStatus(dataDir, metaFile));

    const broadcastStatus = (eventType: 'status' | 'changed', force = false) => {
      const st = getStatus(dataDir, metaFile);
      const sig = getSignature(st);
      if (!force && eventType === 'changed' && sig === lastSignature) return;
      lastSignature = sig;
      const payload = `data: ${JSON.stringify({ type: eventType, ...st })}\n\n`;
      for (const client of clients) {
        try {
          client.write(payload);
        } catch {
          clients.delete(client);
        }
      }
    };

    const scheduleCheck = () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        broadcastStatus('changed', false);
      }, 350);
    };

    try {
      watcher = fs.watch(dataDir, { persistent: false }, (_event, filename) => {
        const name = typeof filename === 'string' ? filename : '';
        if (name && isIgnoredFile(name)) return;
        scheduleCheck();
      });
      watcher.on('error', () => {
        // Fallback polling below keeps live sync working even if fs.watch errors on Windows
      });
    } catch {
      watcher = null;
    }

    // Reliable fallback poll: Microsoft Excel saves atomically via temp-file rename
    const pollInterval = setInterval(() => {
      if (clients.size === 0) return;
      broadcastStatus('changed', false);
    }, 1500);
    pollInterval.unref?.();

    const heartbeat = setInterval(() => {
      for (const client of clients) {
        try {
          client.write(': ping\n\n');
        } catch {
          clients.delete(client);
        }
      }
    }, 25000);
    heartbeat.unref?.();

    server.httpServer?.on('close', () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      clearInterval(pollInterval);
      clearInterval(heartbeat);
      watcher?.close();
      for (const c of clients) {
        try {
          c.end();
        } catch {
          // ignore
        }
      }
      clients.clear();
    });

    server.middlewares.use((req, res, next) => {
      const rawUrl = req.url || '';
      if (!rawUrl.startsWith('/api/local-excel/')) {
        next();
        return;
      }

      const urlObj = new URL(rawUrl, 'http://127.0.0.1');
      const pathname = urlObj.pathname;
      const method = (req.method || 'GET').toUpperCase();

      if (pathname === '/api/local-excel/status' && method === 'GET') {
        sendJson(res, 200, getStatus(dataDir, metaFile));
        return;
      }

      if (pathname === '/api/local-excel/events' && method === 'GET') {
        res.statusCode = 200;
        res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache, no-transform');
        res.setHeader('Connection', 'keep-alive');
        res.flushHeaders?.();

        clients.add(res);
        const st = getStatus(dataDir, metaFile);
        lastSignature = getSignature(st);
        res.write(`data: ${JSON.stringify({ type: 'status', ...st })}\n\n`);

        req.on('close', () => {
          clients.delete(res);
        });
        return;
      }

      if (pathname === '/api/local-excel/file' && method === 'GET') {
        const reqName = urlObj.searchParams.get('name');
        const st = getStatus(dataDir, metaFile);
        const targetName = reqName ? sanitizeFileName(reqName) : st.activeFile;
        if (!targetName) {
          sendJson(res, 404, { error: 'No hay ningún archivo Excel guardado en la carpeta local.' });
          return;
        }
        const fullPath = resolveInsideDataDir(dataDir, targetName);
        if (!fullPath || !fs.existsSync(fullPath)) {
          sendJson(res, 404, { error: `El archivo '${targetName}' no existe en la carpeta local.` });
          return;
        }
        readFileWithRetry(fullPath)
          .then(({ buf, stat }) => {
            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/octet-stream');
            res.setHeader('Cache-Control', 'no-store');
            res.setHeader('X-File-Name', encodeURIComponent(targetName));
            res.setHeader('X-File-Mtime', String(Math.floor(stat.mtimeMs)));
            res.setHeader('X-File-Size', String(stat.size));
            res.end(buf);
          })
          .catch((err) => {
            sendJson(res, 500, {
              error: `No se pudo leer '${targetName}' (puede estar bloqueado por Excel): ${
                err instanceof Error ? err.message : String(err)
              }`,
            });
          });
        return;
      }

      if (pathname === '/api/local-excel/upload' && method === 'POST') {
        const rawName = String(req.headers['x-file-name'] ?? '');
        const safeName = sanitizeFileName(rawName);
        if (!safeName) {
          sendJson(res, 400, { error: 'Nombre o extensión de archivo inválida (solo .xlsx, .xls, .csv).' });
          return;
        }
        const fullPath = resolveInsideDataDir(dataDir, safeName);
        if (!fullPath) {
          sendJson(res, 400, { error: 'Ruta de destino inválida.' });
          return;
        }
        readRawBody(req, MAX_UPLOAD_BYTES)
          .then((buf) => {
            if (buf.length === 0) {
              sendJson(res, 400, { error: 'El archivo está vacío.' });
              return;
            }
            ensureDataDir(dataDir);
            const tmpPath = path.join(dataDir, `.${safeName}.${Date.now()}.tmp`);
            fs.writeFileSync(tmpPath, buf);
            try {
              fs.renameSync(tmpPath, fullPath);
            } catch (renameErr) {
              // Clean temp file if Excel currently holds a lock on the target file
              try {
                fs.unlinkSync(tmpPath);
              } catch {
                // ignore
              }
              throw renameErr;
            }
            writeActiveMeta(metaFile, safeName);
            const updated = getStatus(dataDir, metaFile);
            lastSignature = getSignature(updated);
            broadcastStatus('changed', true);
            sendJson(res, 200, updated);
          })
          .catch((err) => {
            const code = (err as NodeJS.ErrnoException)?.code;
            const lockedHint =
              code === 'EBUSY' || code === 'EPERM' || code === 'EACCES'
                ? ' Cierra el archivo si está abierto en Microsoft Excel e inténtalo de nuevo.'
                : '';
            sendJson(res, 500, {
              error: `No se pudo guardar '${safeName}' en excel/.${lockedHint} (${
                err instanceof Error ? err.message : String(err)
              })`,
            });
          });
        return;
      }

      if (pathname === '/api/local-excel/open-folder' && method === 'POST') {
        const st = getStatus(dataDir, metaFile);
        try {
          openInOsExplorer(dataDir, st.exists ? st.fullPath : null);
          sendJson(res, 200, { ok: true, dataDir: st.dataDir, activeFile: st.activeFile });
        } catch (err) {
          sendJson(res, 500, {
            error: `No se pudo abrir el explorador: ${err instanceof Error ? err.message : String(err)}`,
          });
        }
        return;
      }

      if (pathname === '/api/local-excel/open-file' && method === 'POST') {
        const st = getStatus(dataDir, metaFile);
        if (!st.fullPath || !st.exists) {
          sendJson(res, 404, { error: 'No hay ningún archivo Excel guardado para abrir.' });
          return;
        }
        try {
          openFileInDefaultApp(st.fullPath);
          sendJson(res, 200, { ok: true, fullPath: st.fullPath });
        } catch (err) {
          sendJson(res, 500, {
            error: `No se pudo abrir el Excel: ${err instanceof Error ? err.message : String(err)}`,
          });
        }
        return;
      }

      sendJson(res, 404, { error: 'Ruta no encontrada.' });
    });
  };

  return {
    name: 'local-excel-live-sync',
    configureServer(server) {
      attachMiddleware(server);
    },
    configurePreviewServer(server) {
      attachMiddleware(server);
    },
  };
}
