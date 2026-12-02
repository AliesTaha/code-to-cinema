// gpubench.mjs: run gpubench.html (this folder) in the browser the film is rendered with, on one GPU, and print its numbers as one JSON line.
//   node gpubench.mjs [--gpu 0]        on the node (env_fast.sh sourced); on the Mac without arguments: the Mac's Chrome with the Mac's flags
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { arg as A, launchArgs, viewport, serve, gpusPci, pinEnv } from './lib.mjs';
import puppeteer from 'puppeteer-core';
const argv = process.argv.slice(2), GPU = A(argv, 'gpu', ''); const HERE = path.dirname(fileURLToPath(import.meta.url));
const ENV_ARGS = process.env.HALDEN_CHROME_ARGS ? JSON.parse(process.env.HALDEN_CHROME_ARGS) : null;
const { server, port } = await serve(HERE, async () => {}); let env = { ...process.env }; if (GPU !== '') env = pinEnv(env, (await gpusPci())[+GPU]);
const browser = await puppeteer.launch({ executablePath: process.env.HALDEN_CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, protocolTimeout: 600e3, env, args: launchArgs(1920, 1080, ENV_ARGS) });
let rc = 0;
try { const page = await browser.newPage(); await page.setViewport(viewport(1920, 1080)); page.on('pageerror', e => console.error('[page:ERROR]', e.message));
  await page.goto(`http://127.0.0.1:${port}/gpubench.html`, { waitUntil: 'load' }); console.log(JSON.stringify(await page.evaluate(() => window.__bench())));
} catch (e) { console.error('[gpubench:ERROR]', e.message); rc = 1; }
await browser.close(); server.close(); process.exit(rc);
