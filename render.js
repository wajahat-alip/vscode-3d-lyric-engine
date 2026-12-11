// node render.js              full render
// node render.js --preview    key frames only (out/preview)
// node render.js --tap        tap-to-sync line starts
// node render.js --play       live preview in your browser
'use strict';
const fs = require('fs');
const http = require('http');
const path = require('path');
const { spawn, spawnSync } = require('child_process');
const { buildTimeline, FPS } = require('./app.js');

const ROOT = __dirname;
const p = (...a) => path.join(ROOT, ...a);
const args = process.argv.slice(2);
const has = (f) => args.includes(f);
const readJson = (f) => JSON.parse(fs.readFileSync(p(f), 'utf8'));

function run(cmd, argv, opts = {}) {
  const r = spawnSync(cmd, argv, { cwd: ROOT, stdio: 'inherit', ...opts });
  if (r.error || r.status !== 0) throw new Error(`${cmd} failed: ${r.error ? r.error.message : 'exit ' + r.status}`);
  return r;
}

function python() {
  for (const [cmd, pre] of [['python3', []], ['python', []], ['py', ['-3']]]) {
    const r = spawnSync(cmd, [...pre, '--version'], { encoding: 'utf8' });
    if (!r.error && r.status === 0 && /Python 3/.test(r.stdout + r.stderr)) return (sub) => run(cmd, [...pre, 'audio_analyze.py', sub]);
  }
  throw new Error('Python 3 not found on PATH');
}

function findChrome() {
  const env = process.env;
  const list = [
    env.CHROME_PATH,
    env.PROGRAMFILES && path.join(env.PROGRAMFILES, 'Google/Chrome/Application/chrome.exe'),
    env['PROGRAMFILES(X86)'] && path.join(env['PROGRAMFILES(X86)'], 'Google/Chrome/Application/chrome.exe'),
    env.LOCALAPPDATA && path.join(env.LOCALAPPDATA, 'Google/Chrome/Application/chrome.exe'),
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  ];
  const found = list.find((f) => f && fs.existsSync(f));
  if (!found) throw new Error('Chrome not found. Set CHROME_PATH to the Chrome executable.');
  return found;
}

function serve() {
  const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg' };
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent(req.url.split('?')[0]);
    if (req.method === 'POST' && url === '/tap') {
      // same-origin JSON only, so other web pages cannot edit lyrics.json
      if (req.headers['content-type'] !== 'application/json' || req.headers.origin !== `http://${req.headers.host}`) { res.writeHead(403); return res.end(); }
      let body = '';
      req.on('data', (d) => { body += d; if (body.length > 1e5) req.destroy(); });
      req.on('end', () => {
        try {
          const times = JSON.parse(body);
          if (!Array.isArray(times) || !times.every(Number.isFinite)) throw new Error('bad data');
          const cfg = readJson('lyrics.json');
          fs.copyFileSync(p('lyrics.json'), p('lyrics.backup.json'));
          cfg.lines.forEach((l, i) => { delete l.t; delete l.dur; if (times[i] !== undefined) l.t = Math.round(times[i] * 100) / 100; });
          fs.writeFileSync(p('lyrics.json'), JSON.stringify(cfg, null, 2));
          console.log(`Saved ${times.length} line times to lyrics.json`);
          res.end('ok');
        } catch (e) { res.writeHead(400); res.end(e.message); }
      });
      return;
    }
    const file = path.join(ROOT, url === '/' ? 'index.html' : url);
    if (!file.startsWith(ROOT + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((ok) => server.listen(0, '127.0.0.1', () => ok({ server, url: `http://127.0.0.1:${server.address().port}/` })));
}

async function openPage(puppeteer, url) {
  const browser = await puppeteer.launch({
    executablePath: findChrome(), headless: true,
    args: ['--disable-gpu', '--hide-scrollbars', '--force-color-profile=srgb', '--font-render-hinting=none', '--mute-audio'],
    defaultViewport: { width: 1080, height: 1920, deviceScaleFactor: 1 },
  });
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.error('Page error:', e.message));
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction('window.ready === true', { timeout: 60000 });
  return { browser, page };
}

async function main() {
  const py = python();
  run('ffmpeg', ['-version'], { stdio: 'ignore' });
  fs.mkdirSync(p('out'), { recursive: true });
  py('analyze');
  const timeline = buildTimeline(readJson('lyrics.json'), readJson('assets/analysis.json'));
  fs.writeFileSync(p('assets', 'events.json'), JSON.stringify({ duration: timeline.duration, events: timeline.events }));
  py('clicks');

  const { server, url } = await serve();
  if (has('--tap') || has('--play')) {
    console.log(`Open in Chrome:  ${url}?${has('--tap') ? 'tap' : 'play'}   (Ctrl+C to stop)`);
    return;
  }
  const { default: puppeteer } = await import('puppeteer-core');
  const open = [];
  try {
    if (has('--preview')) {
      const w = await openPage(puppeteer, url);
      open.push(w);
      fs.mkdirSync(p('out', 'preview'), { recursive: true });
      for (const [name, frame] of await w.page.evaluate('window.previews')) {
        await w.page.evaluate((f) => window.renderFrame(f), frame);
        await w.page.screenshot({ path: p('out', 'preview', name + '.png') });
        console.log(`out/preview/${name}.png  (frame ${frame})`);
      }
      return;
    }

    const frames = p('out', 'frames');
    fs.rmSync(frames, { recursive: true, force: true });
    fs.mkdirSync(frames, { recursive: true });
    for (let i = 0; i < 4; i++) open.push(await openPage(puppeteer, url));   // 4 browsers, 1 page each
    const total = timeline.frames;
    let next = 0, done = 0;
    const t0 = Date.now();
    await Promise.all(open.map(async ({ page }) => {
      while (next < total) {
        const f = next++;
        await page.evaluate((n) => window.renderFrame(n), f);
        await page.screenshot({ path: path.join(frames, `f${String(f).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 96, optimizeForSpeed: true });
        if (++done % 120 === 0 || done === total) console.log(`frames ${done}/${total}  (${((Date.now() - t0) / 1000).toFixed(0)}s)`);
      }
    }));

    const dur = String(timeline.duration);
    const video = ['-framerate', String(FPS), '-i', path.join('out', 'frames', 'f%05d.jpg')];
    // JPEG frames are full range; convert to standard bt709 limited range
    const enc = ['-vf', 'scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p',
      '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
      '-crf', '17', '-preset', 'medium', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '-t', dur];
    const music = 'out/video-with-music.mp4', silent = 'out/video-no-music.mp4';
    run('ffmpeg', ['-y', '-v', 'error', ...video, '-i', 'assets/audio_clip.mp3', '-i', 'assets/keyclicks.wav',
      '-filter_complex', '[1:a]volume=0.92[m];[2:a]volume=0.4[k];[m][k]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.95:level=false[a]',
      '-map', '0:v', '-map', '[a]', ...enc, music]);
    run('ffmpeg', ['-y', '-v', 'error', ...video, '-i', 'assets/keyclicks.wav', '-map', '0:v', '-map', '1:a', ...enc, silent]);

    const picks = Array.from({ length: 16 }, (_, i) => Math.floor((i + 0.5) * total / 16));
    run('ffmpeg', ['-y', '-v', 'error', '-i', music, '-vf', `select='${picks.map((n) => `eq(n\\,${n})`).join('+')}',scale=270:480,tile=4x4`,
      '-frames:v', '1', '-q:v', '3', '-update', '1', 'out/verify_grid.jpg']);

    for (const file of [music, silent]) {
      const r = run('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', file], { stdio: 'pipe', encoding: 'utf8' });
      const info = JSON.parse(r.stdout);
      const v = info.streams.find((s) => s.codec_type === 'video');
      const a = info.streams.find((s) => s.codec_type === 'audio');
      const ok = v && a && v.codec_name === 'h264' && v.width === 1080 && v.height === 1920 && v.r_frame_rate === '60/1' &&
        v.pix_fmt === 'yuv420p' && a.codec_name === 'aac' && Math.abs(Number(info.format.duration) - timeline.duration) < 0.15;
      if (!ok) throw new Error(`Validation failed for ${file}`);
      console.log(`OK ${file}: ${v.width}x${v.height} ${v.r_frame_rate} ${v.codec_name}/${a.codec_name} ${Number(info.format.duration).toFixed(2)}s`);
    }
    fs.rmSync(frames, { recursive: true, force: true });
    console.log('Done. See out/ (frames folder removed).');
  } finally {
    if (!has('--tap') && !has('--play')) {
      await Promise.all(open.map((w) => w.browser.close()));
      server.close();
    }
  }
}

main().catch((e) => { console.error('\n' + e.message); process.exit(1); });
