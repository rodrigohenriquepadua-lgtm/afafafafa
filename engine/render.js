// Renderer: drives headless Chrome over the DevTools protocol (zero npm dependencies).
// Run from the film project root (the folder containing index.html + score.js):
//   node engine/render.js stills 1.2 5 @drop     -> out/stills/t_*.png
//   node engine/render.js sheet 0 12 16          -> out/sheet.png (contact sheet of 16 frames in [0,12]s)
//   node engine/render.js board [t …]            -> out/board.png (labelled storyboard: every marker by default)
//   node engine/render.js clip <from> <to>       -> out/clip_<from>-<to>.mp4 (one section WITH sound, for quick previews)
//   node engine/render.js video [workers]        -> out/video.mp4 (silent, parallel Chrome workers)
//   node engine/render.js mux [name]             -> out/<name>.mp4 (video + out/music.wav, shareable H.264/AAC)
//   node engine/render.js check [name]           -> out/check-sheet.png + loudness report of the final file
//   node engine/render.js verify [name]          -> measures sound + picture at every sync marker of the final file (unclear = fail; --allow-unclear)
//   node engine/render.js preview [t]            -> live preview WITH SOUND in your browser (local page, random port)
//   node engine/render.js cast                   -> out/cast.png: every character × 6 expressions/poses (audition sheet)
//   node engine/render.js analyze song.mp3        -> tempo, beats, bars, sections, lyrics of your own song (beats.js)
//   node engine/render.js snap https://site       -> a phone (or --desktop) screenshot of a live site in assets/
//   more: brand brand-from plan qa pacing poster formats srt (engine/tools/*.js)
//   add --gif to clip for a shareable GIF next to the MP4 · --draft for half resolution · --res 1440 (2K) / 2160 (4K) · --format 9:16 · --style neon
// Anywhere a time is expected: seconds (12.5), bar:beat from the score clock (8:2 = T(8, 2)),
// or a named marker from score.js `markers` with an optional offset in seconds (@drop, @drop-2, @drop+0.5).
const { spawn, execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');
const http = require('http');

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'out');
// global flags (before score.js loads, because --format changes its layout)
const RAW_ARGS = process.argv.slice(2);
const flagVal = (name) => { const i = RAW_ARGS.indexOf(name); return i >= 0 ? RAW_ARGS[i + 1] : null; };
if (flagVal('--format')) process.env.ANIM_FORMAT = flagVal('--format');
if (flagVal('--style')) process.env.ANIM_STYLE = flagVal('--style');
const DRAFT = RAW_ARGS.includes('--draft'); // half-resolution frames: 2-4x faster, for iterating
// --res 1440 (2K) / --res 2160 (4K): the frame's SHORT side in pixels. The film still draws on its 1080 stage;
// the canvas scales it up, so lines and text stay sharp (vector) at any size.
const RES = flagVal('--res') ? parseInt(flagVal('--res'), 10) : 0;
// output names carry the format override, the resolution and the draft flag: out/video-9x16-2160p.mp4, out/<name>-9x16.mp4
const SUFFIX = (process.env.ANIM_FORMAT ? '-' + process.env.ANIM_FORMAT.replace(':', 'x') : '') + (process.env.ANIM_STYLE ? '-' + process.env.ANIM_STYLE : '') + (RES && !DRAFT ? `-${RES}p` : '') + (DRAFT ? '-draft' : '');
// `analyze` runs before there is a score (it is how a film cut to someone else's song starts)
if (RAW_ARGS[0] === 'analyze') {
  require('./tools/analyze.js')({ ROOT, OUT, fs, path }, 'analyze', RAW_ARGS.slice(1)).then(() => process.exit(process.exitCode || 0), (e) => { console.error(e.message); process.exit(1); });
  return;
}
const SCORE = require(path.join(ROOT, 'score.js'));
const { FPS, DURATION } = SCORE;
if (!FPS || !DURATION) throw new Error('score.js must export FPS and DURATION');
const UTIL = require('./util');
const [FW, FH] = UTIL.formatSize ? UTIL.formatSize(SCORE.FORMAT) : [1920, 1080]; // frame size (16:9 unless the score says otherwise)
const PORTRAIT = FH > FW;
const SCALE = DRAFT ? 0.5 : RES ? RES / Math.min(FW, FH) : 1;
const thumb = (long) => (PORTRAIT ? `scale=-2:${long}` : `scale=${long}:-2`); // scale thumbnails by the long side
fs.mkdirSync(OUT, { recursive: true });

// ---------- times: seconds | bar:beat | @marker[±sec] ----------
const MARKERS = SCORE.markers || {};
const markerTime = (mk) => (typeof mk === 'number' ? mk : mk.t);
function parseTime(a) {
  const str = String(a).trim();
  let mt = /^@([A-Za-z_]\w*)([+-]\d*\.?\d+)?$/.exec(str);
  if (mt) {
    if (!(mt[1] in MARKERS)) throw new Error(`unknown marker @${mt[1]} (markers in score.js: ${Object.keys(MARKERS).join(', ') || 'none — add a markers object to SCORE'})`);
    return markerTime(MARKERS[mt[1]]) + (mt[2] ? parseFloat(mt[2]) : 0);
  }
  mt = /^(\d+):(\d*\.?\d+)$/.exec(str);
  if (mt) {
    if (typeof SCORE.T !== 'function') throw new Error(`${str}: bar:beat times need score.js to export T`);
    return SCORE.T(parseInt(mt[1], 10), parseFloat(mt[2]));
  }
  const t = Number(str);
  if (str === '' || !Number.isFinite(t)) throw new Error(`not a time: "${a}" (use seconds, bar:beat, or @marker)`);
  return t;
}
// "bar 8:2.5" for a time, from the score clock (if there is one)
function barBeat(t) {
  const c = SCORE.clock;
  if (!c || !c.beatPos) return '';
  const bpb = Math.round(c.BAR / c.BEAT) || 4, p = c.beatPos(t);
  const bar = Math.floor(p / bpb), beat = +(p - bar * bpb).toFixed(2);
  return p < 0 ? '' : `bar ${bar}:${beat}`;
}
// Frames must be a pure function of t (parallel workers draw any frame in any order), and the
// score must give the same events on every run. Warn about the usual ways that breaks.
function lintDeterminism() {
  const html = fs.existsSync(path.join(ROOT, 'index.html')) ? fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8') : '';
  const files = new Set(['score.js', 'song.js']);
  for (const m of html.matchAll(/<script\s+src="([^"]+)"/g)) if (!m[1].startsWith('engine/')) files.add(m[1]);
  const bad = /\b(Math\.random|Date\.now|performance\.now|new Date)\s*\(/;
  const hits = [];
  for (const f of files) {
    const fp = path.join(ROOT, f);
    if (!fs.existsSync(fp)) continue;
    fs.readFileSync(fp, 'utf8').split('\n').forEach((line, i) => { if (bad.test(line.replace(/\/\/.*$/, ''))) hits.push(`${f}:${i + 1}: ${line.trim().slice(0, 90)}`); });
  }
  if (hits.length) console.warn(`warning: frames must be a pure function of t. Use U.hash / U.mulberry32(seed) and t instead of:\n  ${hits.join('\n  ')}`);
  // brand.json claims.forbidden: phrases the film must never say (e.g. "#1 on Google", "guaranteed")
  let brand = null;
  try { brand = JSON.parse(fs.readFileSync(path.join(ROOT, 'brand.json'), 'utf8')); } catch (e) { /* no brand kit */ }
  const forbidden = (brand && brand.claims && brand.claims.forbidden) || [];
  const found = [];
  for (const f of files) {
    const fp = path.join(ROOT, f);
    if (!fs.existsSync(fp)) continue;
    fs.readFileSync(fp, 'utf8').split('\n').forEach((line, i) => { for (const ph of forbidden) if (line.toLowerCase().includes(String(ph).toLowerCase())) found.push(`${f}:${i + 1}: "${ph}"`); });
  }
  if (found.length) console.warn(`warning: brand.json forbids these claims, and the film says them:\n  ${found.join('\n  ')}`);
}
const sectionAt = (t) => (SCORE.S ? (Object.entries(SCORE.S).find(([, [a, b]]) => t >= a && t < b) || [''])[0] : '');

function findChrome() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const mac = ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'];
  for (const p of mac) if (fs.existsSync(p)) return p;
  for (const bin of ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser']) {
    try { return execFileSync('which', [bin]).toString().trim(); } catch (e) { /* next */ }
  }
  throw new Error('Chrome/Chromium not found. Set CHROME_PATH=/path/to/chrome');
}
const CHROME = findChrome();
const FFMPEG = process.env.FFMPEG_PATH || 'ffmpeg';
const FFPROBE = process.env.FFPROBE_PATH || 'ffprobe';

const MIME = { '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.mp4': 'video/mp4', '.html': 'text/html', '.js': 'text/javascript', '.ttf': 'font/ttf', '.otf': 'font/otf', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.svg': 'image/svg+xml', '.json': 'application/json' };
let PAGE = null;
// Serve over HTTP: Chrome refuses @font-face / FontFace loads from file:// URLs.
// Only files INSIDE the project folder are served (checked after resolving symlinks), read-only, localhost only.
const ROOT_REAL = fs.realpathSync(ROOT);
const inside = (p) => p === ROOT_REAL || p.startsWith(ROOT_REAL + path.sep);
function resolveSafe(url) {
  let rel;
  try { rel = decodeURIComponent(url.split('?')[0]); } catch (e) { return null; }
  if (rel.includes('\0')) return null;
  const f = path.resolve(ROOT_REAL, '.' + path.posix.normalize('/' + rel));
  if (!inside(f) || !fs.existsSync(f)) return null;
  const real = fs.realpathSync(f);
  if (!inside(real) || fs.statSync(real).isDirectory()) return null;
  return real;
}
const HOOKS = []; // extra routes (the live preview adds /__events and /__clip)
function serve() {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      for (const h of HOOKS) if (h(req, res)) return;
      if ((req.method === 'GET' || req.method === 'HEAD') && req.url.split(/[?#]/)[0] === '/__preview') {
        // the film's own page + the preview player (the page itself is never written to disk)
        const html = fs.readFileSync(path.join(ROOT_REAL, 'index.html'), 'utf8').replace('</body>', '<script src="engine/video/player.js"></script>\n</body>');
        res.writeHead(200, { 'Content-Type': 'text/html', 'Cache-Control': 'no-store' });
        return res.end(req.method === 'HEAD' ? undefined : html);
      }
      const f = (req.method === 'GET' || req.method === 'HEAD') ? resolveSafe(req.url) : null;
      if (!f) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      if (req.method === 'HEAD') return res.end();
      fs.createReadStream(f).pipe(res);
    });
    srv.listen(0, '127.0.0.1', () => { PAGE = `http://127.0.0.1:${srv.address().port}/index.html`; resolve(srv); });
  });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Every Chrome this script launches is tracked and killed on exit or failure — and ONLY those.
// Each Chrome runs in its own process group, so killing the group takes its helper
// processes (renderer, GPU, network) with it — nothing outside that group is ever touched.
const launched = new Set();
function killChrome(p) {
  try { process.kill(-p.pid, 'SIGKILL'); } catch (e) { try { p.kill('SIGKILL'); } catch (e2) { /* already gone */ } }
}
function cleanup() { for (const p of launched) killChrome(p); launched.clear(); }
process.on('exit', cleanup);
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { cleanup(); process.exit(130); });

// Chrome picks its own free debugging port (--remote-debugging-port=0) and writes it to
// <profile>/DevToolsActivePort, so the renderer never assumes any port is free.

async function launch() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'anim-chrome-'));

  const chromeArgs = [
    '--headless',
    '--no-sandbox',
    '--disable-setuid-sandbox',
    '--disable-dev-shm-usage',
    '--disable-gpu',
    '--disable-extensions',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
    '--disable-backgrounding-occluded-windows',
    '--disable-background-networking',
    '--disable-features=VizDisplayCompositor',
    '--no-first-run',
    '--no-default-browser-check',
    '--remote-debugging-port=0',
    `--user-data-dir=${dir}`,
    '--force-device-scale-factor=1',
    '--window-size=1920,1080',
    'about:blank',
  ];

  const proc = spawn(CHROME, chromeArgs, {
    stdio: ['ignore', 'ignore', 'pipe'],
    detached: process.platform !== 'win32',
  });

  launched.add(proc);

  let chromeError = '';
  let spawnError = null;

  if (proc.stderr) {
    proc.stderr.on('data', (data) => {
      chromeError += data.toString();
      chromeError = chromeError.slice(-6000);
    });
  }

  proc.on('error', (err) => {
    spawnError = err;
  });

  const portFile = path.join(dir, 'DevToolsActivePort');

  for (let i = 0; i < 300; i++) {
    if (spawnError || proc.exitCode !== null) break;

    try {
      const content = fs.readFileSync(portFile, 'utf8');
      const port = parseInt(content.split('\n')[0], 10);

      if (!Number.isInteger(port) || port <= 0) {
        throw new Error('Invalid Chrome debugging port');
      }

      const response = await fetch(
        `http://127.0.0.1:${port}/json/list`
      );

      if (response.ok) {
        const list = await response.json();
        const pg = list.find((x) => x.type === 'page');

        if (pg) {
          return { proc, ws: pg.webSocketDebuggerUrl, dir };
        }
      }
    } catch (e) {
      // Chrome is still starting.
    }

    await sleep(100);
  }

  killChrome(proc);
  launched.delete(proc);

  try {
    fs.rmSync(dir, {
      recursive: true,
      force: true,
      maxRetries: 10,
      retryDelay: 100,
    });
  } catch (e) {}

  const reason = spawnError
    ? spawnError.message
    : chromeError || `exit code: ${proc.exitCode}`;

  throw new Error(
    `Chrome failed to start (${CHROME}).\n` +
    `Diagnostic information:\n${reason}`
  );
}
