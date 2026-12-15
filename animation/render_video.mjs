#!/usr/bin/env node
/**
 * Headless 1080p 60fps MP4 exporter for the 200 L Steel Drum Dynamics animation.
 *
 * Uses Playwright (driving local Chrome/Edge with WebGL) + FFmpeg (ffmpeg-static)
 * to capture deterministic 60fps frames of the UI-less ?export=1 view and encode
 * an H.264 MP4 at animation/drum_simulation_demo.mp4.
 *
 * Usage:
 *   node animation/render_video.mjs [--fps 60] [--width 1920] [--height 1080] [--scene dynamics|instrumentation] [--out animation/drum_simulation_demo.mp4]
 */

import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import ffmpegPath from 'ffmpeg-static';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const workspaceRoot = path.resolve(__dirname, '..');

function parseArgs(argv) {
  const opts = {
    fps: 60,
    width: 1920,
    height: 1080,
    scene: 'dynamics',
    out: path.join(__dirname, 'drum_simulation_demo.mp4'),
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--fps' && argv[i + 1]) opts.fps = Number(argv[++i]);
    else if (arg === '--width' && argv[i + 1]) opts.width = Number(argv[++i]);
    else if (arg === '--height' && argv[i + 1]) opts.height = Number(argv[++i]);
    else if (arg === '--scene' && argv[i + 1]) opts.scene = argv[++i];
    else if (arg === '--out' && argv[i + 1]) {
      const rawOut = argv[++i];
      opts.out = path.isAbsolute(rawOut) ? rawOut : path.resolve(process.cwd(), rawOut);
    }
  }
  return opts;
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.dat': 'text/plain; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};

function startStaticServer(rootDir) {
  const server = http.createServer((req, res) => {
    const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
    const safeRel = path.normalize(urlPath).replace(/^(\.\.(\/|\\|$))+/, '');
    let filePath = path.join(rootDir, safeRel);

    if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
      filePath = path.join(filePath, 'index.html');
    }

    if (!filePath.startsWith(rootDir) || !fs.existsSync(filePath)) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    fs.createReadStream(filePath).pipe(res);
  });

  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, port: addr.port });
    });
  });
}

function findBrowserExecutable() {
  const candidates = [
    process.env.CHROME_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    path.join(process.env.LOCALAPPDATA || '', 'Google\\Chrome\\Application\\chrome.exe'),
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  ].filter(Boolean);

  for (const exe of candidates) {
    if (fs.existsSync(exe)) return exe;
  }
  return null;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (!ffmpegPath) {
    throw new Error('ffmpeg-static binary path could not be resolved.');
  }

  const executablePath = findBrowserExecutable();
  if (!executablePath) {
    throw new Error('Could not find Chrome or Edge executable. Set CHROME_PATH env var.');
  }

  fs.mkdirSync(path.dirname(opts.out), { recursive: true });

  console.log(`Starting static server rooted at: ${workspaceRoot}`);
  const { server, port } = await startStaticServer(workspaceRoot);
  const targetUrl = `http://127.0.0.1:${port}/animation/index.html?export=1&scene=${encodeURIComponent(opts.scene)}`;

  let browser;
  let ffmpegProc;

  try {
    console.log(`Launching headless browser: ${executablePath}`);
    browser = await chromium.launch({
      executablePath,
      headless: true,
      args: [
        '--headless=new',
        '--no-sandbox',
        '--disable-dev-shm-usage',
        '--enable-webgl',
        '--ignore-gpu-blocklist',
        '--use-gl=angle',
        '--use-angle=swiftshader-webgl',
        '--enable-unsafe-swiftshader',
      ],
    });

    const context = await browser.newContext({
      viewport: { width: opts.width, height: opts.height },
      deviceScaleFactor: 1,
    });
    const page = await context.newPage();

    const errors = [];
    page.on('pageerror', (err) => errors.push(`PAGEERROR: ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`CONSOLE_ERROR: ${msg.text()}`);
    });

    console.log(`Loading ${targetUrl} at ${opts.width}x${opts.height}...`);
    await page.goto(targetUrl, { waitUntil: 'networkidle', timeout: 30000 });
    await page.waitForFunction(
      () =>
        window.__drumApp &&
        document.getElementById('loading-overlay')?.classList.contains('is-hidden'),
      null,
      { timeout: 20000 },
    );
    await page.evaluate(() => document.fonts?.ready);

    const totalDuration = await page.evaluate(() => window.__drumApp.getTotalDuration());
    const totalFrames = Math.ceil(totalDuration * opts.fps);
    const dtStep = 1.0 / opts.fps;

    console.log(
      `Rendering ${totalFrames} frames (${totalDuration.toFixed(3)} s @ ${opts.fps} fps) -> ${opts.out}`,
    );

    ffmpegProc = spawn(
      ffmpegPath,
      [
        '-y',
        '-f',
        'image2pipe',
        '-vcodec',
        'png',
        '-r',
        String(opts.fps),
        '-i',
        '-',
        '-c:v',
        'libx264',
        '-pix_fmt',
        'yuv420p',
        '-crf',
        '17',
        '-preset',
        'medium',
        '-r',
        String(opts.fps),
        '-movflags',
        '+faststart',
        opts.out,
      ],
      { stdio: ['pipe', 'ignore', 'pipe'] },
    );

    let ffmpegStderr = '';
    ffmpegProc.stderr.on('data', (chunk) => {
      ffmpegStderr += chunk.toString();
    });

    const startTime = Date.now();

    for (let frame = 0; frame < totalFrames; frame++) {
      const tDemo = frame * dtStep;
      await page.evaluate(
        ([t, dt]) => {
          window.__drumApp.stepToDemoTime(t, dt);
        },
        [tDemo, dtStep],
      );

      const pngBuffer = await page.screenshot({ type: 'png' });
      const ok = ffmpegProc.stdin.write(pngBuffer);
      if (!ok) {
        await once(ffmpegProc.stdin, 'drain');
      }

      if ((frame + 1) % opts.fps === 0 || frame + 1 === totalFrames) {
        const pct = (((frame + 1) / totalFrames) * 100).toFixed(1);
        const elapsedSec = ((Date.now() - startTime) / 1000).toFixed(1);
        console.log(`  Frame ${frame + 1}/${totalFrames} (${pct}%) — ${elapsedSec}s elapsed`);
      }
    }

    ffmpegProc.stdin.end();
    const [exitCode] = await once(ffmpegProc, 'close');

    if (exitCode !== 0) {
      throw new Error(`FFmpeg exited with code ${exitCode}:\n${ffmpegStderr}`);
    }
    if (errors.length > 0) {
      console.warn('Browser reported errors during render:\n' + errors.join('\n'));
    }

    const stat = fs.statSync(opts.out);
    console.log(
      `Done! Saved ${(stat.size / (1024 * 1024)).toFixed(2)} MB MP4 to ${opts.out}`,
    );
  } finally {
    if (browser) await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
