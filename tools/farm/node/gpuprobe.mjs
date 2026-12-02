// gpuprobe.mjs: which device does this Chrome draw WebGL on?  Runs on the farm node (and on the Mac, for the same table).
//   node tools/farm/node/gpuprobe.mjs '<JSON array of GPU flags>' [--label name] [--bench] [--hold <seconds>]
// Prints one JSON line: the WebGL renderer and vendor strings, limits and extensions the film depends on, what chrome://gpu says about
// WebGL / canvas / rasterisation and its GL_RENDERER line, and (with --bench) the time a heavy 1920x1080 fragment shader takes to draw 20 times and read back:
// a few milliseconds on a GPU, seconds in software.
// The browser is HALDEN_CHROME (default: the Mac's Chrome). The process environment is passed on to it (LD_LIBRARY_PATH, VK_DRIVER_FILES, DRI_PRIME ...).
import puppeteer from 'puppeteer-core';
const argv = process.argv.slice(2); const flags = argv[0] && argv[0].startsWith('[') ? JSON.parse(argv[0]) : ['--use-angle=metal'];
const opt = k => { const i = argv.indexOf('--' + k); return i < 0 ? '' : (argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : true); };
const out = { label: opt('label') || '', flags: flags.join(' ') };
let browser;
try {
  browser = await puppeteer.launch({ executablePath: process.env.HALDEN_CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, protocolTimeout: 120000,
    args: [...flags, '--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl', '--hide-scrollbars', '--mute-audio', '--force-device-scale-factor=1', '--window-size=1600,1000', '--force-color-profile=srgb', '--no-first-run', '--no-default-browser-check'] });
  out.version = await browser.version();
  const page = await browser.newPage();
  await page.goto('about:blank');
  out.webgl = await page.evaluate(bench => {
    const c = document.createElement('canvas'); c.width = 1920; c.height = 1080; const g = c.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true });
    if (!g) return { error: 'no webgl2 context' };
    const e = g.getExtension('WEBGL_debug_renderer_info'), an = g.getExtension('EXT_texture_filter_anisotropic');
    const r = { renderer: e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : '?', vendor: e ? g.getParameter(e.UNMASKED_VENDOR_WEBGL) : '?', version: g.getParameter(g.VERSION), glsl: g.getParameter(g.SHADING_LANGUAGE_VERSION),
      maxTex: g.getParameter(g.MAX_TEXTURE_SIZE), max3D: g.getParameter(g.MAX_3D_TEXTURE_SIZE), maxCube: g.getParameter(g.MAX_CUBE_MAP_TEXTURE_SIZE), maxRB: g.getParameter(g.MAX_RENDERBUFFER_SIZE), maxSamples: g.getParameter(g.MAX_SAMPLES),
      maxAniso: an ? g.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT) : 0, maxVaryings: g.getParameter(g.MAX_VARYING_VECTORS), maxFragUniforms: g.getParameter(g.MAX_FRAGMENT_UNIFORM_VECTORS), maxTexUnits: g.getParameter(g.MAX_TEXTURE_IMAGE_UNITS),
      floatRT: !!g.getExtension('EXT_color_buffer_float'), halfFloatRT: !!g.getExtension('EXT_color_buffer_half_float'), floatBlend: !!g.getExtension('EXT_float_blend'), floatLinear: !!g.getExtension('OES_texture_float_linear'),
      s3tc: !!g.getExtension('WEBGL_compressed_texture_s3tc'), bptc: !!g.getExtension('EXT_texture_compression_bptc'), astc: !!g.getExtension('WEBGL_compressed_texture_astc'), etc: !!g.getExtension('WEBGL_compressed_texture_etc'),
      precision: ['HIGH_FLOAT', 'MEDIUM_FLOAT', 'LOW_FLOAT'].map(p => { const f = g.getShaderPrecisionFormat(g.FRAGMENT_SHADER, g[p]); return `${f.rangeMin}/${f.rangeMax}/${f.precision}`; }).join(' ') };
    if (bench) {
      const sh = (t, s) => { const o = g.createShader(t); g.shaderSource(o, s); g.compileShader(o); return o; }, p = g.createProgram();
      g.attachShader(p, sh(g.VERTEX_SHADER, '#version 300 es\nin vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }'));
      g.attachShader(p, sh(g.FRAGMENT_SHADER, '#version 300 es\nprecision highp float; out vec4 o; uniform float u; void main(){ vec2 p = gl_FragCoord.xy / 1080.; float s = 0.; for (int i = 0; i < 400; i++) { p = vec2(sin(p.x * 1.7 + u + float(i) * .01) , cos(p.y * 1.3 - s)); s += p.x * p.y; } o = vec4(fract(s), fract(s * 7.), fract(s * 13.), 1.); }'));
      g.linkProgram(p); g.useProgram(p); const b = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, b); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW);
      const l = g.getAttribLocation(p, 'a'); g.enableVertexAttribArray(l); g.vertexAttribPointer(l, 2, g.FLOAT, false, 0, 0); const px = new Uint8Array(4), u = g.getUniformLocation(p, 'u');
      g.uniform1f(u, 0); g.drawArrays(g.TRIANGLES, 0, 3); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px);      // compile and warm up
      const t0 = performance.now(); for (let i = 0; i < 20; i++) { g.uniform1f(u, i * 0.1); g.drawArrays(g.TRIANGLES, 0, 3); } g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); r.bench_ms = Math.round(performance.now() - t0);
      if (bench > 1) { const end = performance.now() + bench * 1000; let n = 0; while (performance.now() < end) { for (let i = 0; i < 20; i++) { g.uniform1f(u, i * 0.1 + n); g.drawArrays(g.TRIANGLES, 0, 3); } g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); n++; } r.held_s = bench; r.held_rounds = n; }
    }
    return r;
  }, opt('hold') ? +opt('hold') : (opt('bench') ? 1 : 0));      // --hold <seconds>: keep the GPU busy that long, so nvidia-smi can show which one it is
  // a 2D canvas with text: is it drawn by the GPU, and with which font machinery (the film's screens, files and stencils are 2D canvases used as textures)
  await page.goto('chrome://gpu', { waitUntil: 'load' }); await new Promise(r => setTimeout(r, 2500));
  const txt = await page.evaluate(() => { const walk = n => (n.shadowRoot ? walk(n.shadowRoot) : '') + [...n.childNodes].map(c => c.nodeType === 3 ? c.textContent : c.nodeType === 1 ? walk(c) + '\n' : '').join(''); return walk(document.body); });
  const raw = txt.split('\n').map(s => s.replace(/\s+/g, ' ').trim()).filter(Boolean), lines = [];
  for (let i = 0; i < raw.length; i++) { if (/^[A-Za-z0-9_ ]{2,48}:?$/.test(raw[i]) && raw[i + 1] && !/:$/.test(raw[i + 1])) { lines.push(raw[i].replace(/:$/, '') + ': ' + raw[i + 1]); i++; } else lines.push(raw[i]); }      // a label and its value are separate elements
  const pick = re => lines.filter(s => re.test(s)).map(s => s.slice(0, 220));
  out.gpu = { features: pick(/^(Canvas|Compositing|Rasterization|WebGL|WebGL2|WebGPU|Vulkan|OpenGL|Skia Graphite|Direct Rendering Display Compositor|Multiple Raster Threads|Video Decode|GPU Rasterization)\s*:/i).slice(0, 16),
    renderer: pick(/GL_RENDERER|GL_VENDOR|GL_VERSION|Display type|ANGLE commit|Skia Backend|GrContext|Graphite|Vulkan API|gl_implementation|GL implementation parts|Driver vendor|Driver version|Active/i).slice(0, 14),
    problems: pick(/disabled|unavailable|software only|blocklist|blacklist/i).slice(0, 8) };
} catch (e) { out.error = String(e.message || e).slice(0, 400); }
if (browser) await browser.close();
console.log(JSON.stringify(out));
