import { defineConfig } from 'vite';
import fs from 'node:fs/promises';
import path from 'node:path';

// Folder holding the Strudel .js song files. Override with STRUDEL_SONGS=/some/dir npm run dev
const SONGS_DIR = path.resolve(process.env.STRUDEL_SONGS || 'songs');

const safeName = (name) => {
  const base = path.basename(decodeURIComponent(name));
  if (!/^[\w.\- ]+\.js$/.test(base)) throw new Error(`invalid song name: ${name}`);
  return base;
};

/**
 * Tiny dev-server API so the app can list, load and save songs on disk,
 * and get notified when a song file is edited in an external editor.
 *   GET  /api/songs          -> ["hardtek-300.js", ...]
 *   GET  /api/songs/:name    -> file contents
 *   PUT  /api/songs/:name    -> write body to file
 * WS event "songs:changed" { name, code } fires when a file changes on disk.
 */
function strudelSongs() {
  const lastWritten = new Map(); // name -> code we wrote ourselves (to avoid echo)
  return {
    name: 'strudel-songs',
    async configureServer(server) {
      await fs.mkdir(SONGS_DIR, { recursive: true });
      server.watcher.add(SONGS_DIR);
      const onFs = async (file, kind) => {
        if (path.dirname(file) !== SONGS_DIR || !file.endsWith('.js')) return;
        const name = path.basename(file);
        let code = null;
        if (kind !== 'unlink') code = await fs.readFile(file, 'utf8').catch(() => null);
        if (code !== null && lastWritten.get(name) === code) return;
        server.ws.send({ type: 'custom', event: 'songs:changed', data: { name, code, kind } });
      };
      server.watcher.on('change', (f) => onFs(f, 'change'));
      server.watcher.on('add', (f) => onFs(f, 'add'));
      server.watcher.on('unlink', (f) => onFs(f, 'unlink'));

      // static files next to the songs (e.g. songs/samples/*.ogg -> /files/samples/*.ogg)
      const types = { '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.flac': 'audio/flac', '.json': 'application/json' };
      server.middlewares.use('/files', async (req, res) => {
        const rel = path.normalize(decodeURIComponent(req.url.split('?')[0])).replace(/^([/\\]|\.\.)+/, '');
        const file = path.join(SONGS_DIR, rel);
        if (!file.startsWith(SONGS_DIR + path.sep)) return ((res.statusCode = 403), res.end());
        try {
          const data = await fs.readFile(file);
          res.setHeader('content-type', types[path.extname(file)] || 'application/octet-stream');
          res.end(data);
        } catch {
          res.statusCode = 404;
          res.end();
        }
      });

      server.middlewares.use('/api/songs', async (req, res) => {
        try {
          const name = req.url.replace(/^\/+/, '').split('?')[0];
          if (!name) {
            const files = (await fs.readdir(SONGS_DIR)).filter((f) => f.endsWith('.js')).sort();
            res.setHeader('content-type', 'application/json');
            return res.end(JSON.stringify(files));
          }
          const file = path.join(SONGS_DIR, safeName(name));
          if (req.method === 'GET') {
            res.setHeader('content-type', 'text/javascript; charset=utf-8');
            return res.end(await fs.readFile(file, 'utf8'));
          }
          if (req.method === 'PUT') {
            let body = '';
            for await (const chunk of req) body += chunk;
            lastWritten.set(path.basename(file), body);
            await fs.writeFile(file, body, 'utf8');
            return res.end('ok');
          }
          res.statusCode = 405;
          res.end();
        } catch (err) {
          res.statusCode = err.code === 'ENOENT' ? 404 : 400;
          res.end(String(err.message || err));
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [strudelSongs()],
  server: { watch: { ignored: ['**/node_modules/**'] } },
});
