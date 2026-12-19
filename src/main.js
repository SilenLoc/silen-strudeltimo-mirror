// Strudel player: loads Strudel .js song files and plays them with the official
// Strudel REPL (@strudel/repl) — same engine, sounds and prebake as strudel.cc.
import '@strudel/repl'; // registers the <strudel-editor> web component

const $ = (sel) => document.querySelector(sel);
const statusEl = $('#status');
const errorEl = $('#error');
const playBtn = $('#play');
const filenameEl = $('#filename');
const songsEl = $('#songs');

const setStatus = (text, kind = '') => {
  statusEl.textContent = text;
  statusEl.className = `status ${kind}`;
};
const showError = (err) => {
  errorEl.hidden = !err;
  errorEl.textContent = err ? String(err.message || err) : '';
};

// ---- Strudel REPL ------------------------------------------------------------

const replEl = document.createElement('strudel-editor');
replEl.setAttribute('code', '// loading…');
$('#editor').append(replEl); // the component mounts its editor right after itself
const editor = replEl.editor; // StrudelMirror instance (codemirror + strudel repl)
editor.updateSettings({ ...replEl.settings, fontSize: 15, fontFamily: 'ui-monospace, "JetBrains Mono", monospace' });

let wasStarted = false;
replEl.addEventListener('update', ({ detail: state }) => {
  showError(state.error);
  markDirty();
  if (state.started !== wasStarted) {
    wasStarted = state.started;
    playBtn.textContent = state.started ? '⟳ Update' : '▶ Play';
    playBtn.classList.toggle('playing', state.started);
    if (!state.started) setStatus('stopped');
  }
  if (state.error) setStatus('error', 'err');
  else if (state.started) setStatus(`playing ${current.name || 'untitled'}`, 'ok');
});

const loading = editor.prebaked.then(
  () => setStatus('ready · Ctrl+Enter to play', 'ok'),
  (err) => (console.error(err), setStatus('sample loading failed (synths still work)', 'err')),
);

// ---- File handling ---------------------------------------------------------

const current = { name: null, savedCode: '' };

function markDirty() {
  filenameEl.textContent = current.name ? `songs/${current.name}` : 'untitled (not in songs/)';
  filenameEl.classList.toggle('dirty', editor.code !== current.savedCode);
}

function load(name, code, { autoplay = false } = {}) {
  current.name = name;
  current.savedCode = code;
  editor.setCode(code);
  markDirty();
  renderList();
  if (name) history.replaceState(null, '', `?song=${encodeURIComponent(name)}`);
  if (autoplay) editor.evaluate();
}

async function fetchSong(name) {
  const res = await fetch(`/api/songs/${encodeURIComponent(name)}`);
  if (!res.ok) throw new Error(await res.text());
  return res.text();
}

let songList = [];
async function refreshList() {
  songList = await fetch('/api/songs').then((r) => r.json());
  renderList();
}
function renderList() {
  songsEl.replaceChildren(
    ...songList.map((name) => {
      const li = document.createElement('li');
      li.textContent = name;
      li.title = name;
      li.classList.toggle('active', name === current.name);
      li.onclick = async () => {
        if (editor.code !== current.savedCode && !confirm('Discard unsaved changes?')) return;
        const playing = editor.repl.scheduler.started;
        load(name, await fetchSong(name), { autoplay: playing });
      };
      return li;
    }),
  );
}

async function save() {
  let name = current.name;
  if (!name) {
    name = prompt('Save as (file name in songs/):', 'my-song.js');
    if (!name) return;
    if (!name.endsWith('.js')) name += '.js';
  }
  const res = await fetch(`/api/songs/${encodeURIComponent(name)}`, { method: 'PUT', body: editor.code });
  if (!res.ok) return setStatus(`save failed: ${await res.text()}`, 'err');
  current.name = name;
  current.savedCode = editor.code;
  markDirty();
  await refreshList();
  setStatus(`saved ${name}`, 'ok');
}

function download() {
  const blob = new Blob([editor.code], { type: 'text/javascript' });
  const a = Object.assign(document.createElement('a'), {
    href: URL.createObjectURL(blob),
    download: current.name || 'strudel-song.js',
  });
  a.click();
  URL.revokeObjectURL(a.href);
}

async function openLocalFile(file) {
  const code = await file.text();
  // local files are loaded unsaved; Save writes them into songs/
  load(null, code);
  current.savedCode = '';
  current.name = null;
  markDirty();
  setStatus(`opened ${file.name} — Save to copy into songs/`, 'ok');
}

// ---- UI wiring -------------------------------------------------------------

playBtn.onclick = async () => {
  // the first mousedown starts loading superdough's AudioWorklets (distort, crush…);
  // wait for them so the first notes don't miss their effects
  await editor.prebaked;
  await globalThis.initAudioOnFirstClick?.();
  editor.evaluate();
};
$('#stop').onclick = () => editor.stop();
$('#save').onclick = save;
$('#download').onclick = download;
$('#new').onclick = () => {
  if (editor.code !== current.savedCode && !confirm('Discard unsaved changes?')) return;
  load(null, `setcpm(140/4)\n\n$: s("bd*4").bank("RolandTR909")\n`);
};
$('#open').onchange = (e) => e.target.files[0] && openLocalFile(e.target.files[0]);

document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === 's') {
    e.preventDefault();
    save();
  }
});

// drag & drop .js files
let dragDepth = 0;
addEventListener('dragenter', (e) => (e.preventDefault(), ++dragDepth, document.body.classList.add('dragging')));
addEventListener('dragleave', () => --dragDepth <= 0 && ((dragDepth = 0), document.body.classList.remove('dragging')));
addEventListener('dragover', (e) => e.preventDefault());
addEventListener('drop', (e) => {
  e.preventDefault();
  dragDepth = 0;
  document.body.classList.remove('dragging');
  const file = e.dataTransfer.files[0];
  file && openLocalFile(file);
});

// live reload when a song file is edited on disk (e.g. in your own editor)
if (import.meta.hot) {
  import.meta.hot.on('songs:changed', async ({ name, code, kind }) => {
    await refreshList();
    if (name !== current.name || kind === 'unlink' || code == null) return;
    if (editor.code !== current.savedCode) {
      setStatus(`${name} changed on disk (you have unsaved edits — not reloaded)`, 'err');
      return;
    }
    const playing = editor.repl.scheduler.started;
    load(name, code, { autoplay: playing });
    setStatus(`reloaded ${name} from disk`, 'ok');
  });
}

// ---- boot ------------------------------------------------------------------

(async () => {
  await refreshList();
  const wanted = new URLSearchParams(location.search).get('song');
  const first = songList.includes(wanted) ? wanted : songList[0];
  if (first) load(first, await fetchSong(first));
  else load(null, `// no songs yet — write some Strudel and hit Save\nsetcpm(120/4)\n$: s("bd sd")\n`);
  await loading;
})();
