/* npm install once, then:
     node build.mjs                      -> ../toms-propel.html, the finished page: one file, nothing loaded from outside
     node build.mjs page NAME [stub]     -> out/NAME.html, the page for testing. stub = a flat sketch in place of the 3D
     node build.mjs reel NAME            -> out/NAME.html, the stage on its own (see reel.js)
     node build.mjs dev NAME [bike|place] -> out/NAME.html, the test rig. bike or place = only that one real, the other a stand-in */
import { build } from 'esbuild'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url)), at = f => path.join(here, f), read = f => fs.readFileSync(at(f), 'utf8').trim(), [what = 'page', name, only] = process.argv.slice(2);
const swap = { name: 'swap', setup(b) { b.onResolve({ filter: /^\.\/(bike|place|stage)\.js$/ }, a => { const m = a.path.slice(2, -3); return m === 'stage' ? (only === 'stub' ? { path: at('standin-stage.js') } : undefined) : what !== 'page' && only && only !== m ?  { path: at(`standin-${m}.js`) } : undefined; }); } };
const r = await build({ plugins: [swap], entryPoints: [at(what === 'page' ? 'ui.js' : what + '.js')], bundle: true, minify: what === 'page', write: false, format: 'iife', legalComments: 'none', logLevel: 'warning' }), js = r.outputFiles[0].text.replace(/<\/script/g, '<\\/script').trim();
const put = (h, k, v) => { if (!h.includes(k)) throw new Error('missing ' + k); return h.split(k).join(v); };
let h; if (what !== 'page') h = `<!DOCTYPE html><meta charset=utf-8><style>html,body{margin:0;background:#000;overflow:hidden}canvas{display:block}</style><canvas></canvas><script>${what === 'reel' ? read('parts.js') + '\nglobalThis.PARTS_T=PARTS;' : ''}</script><script>${js}</script>`;
else { h = fs.readFileSync(at('shell.html'), 'utf8'); h = put(h, '/*PARTS*/', read('parts.js')); h = put(h, '/*CSS*/', read('style.css')); h = put(h, '/*FONTS*/', read('fonts/fonts.css')); h = put(h, '/*JS*/', `/* Includes three.js. ${read('node_modules/three/LICENSE').replace(/\*\//g, '')} */\n` + js); }
if (name) fs.mkdirSync(at('out'), { recursive: true }); const out = name ? at(`out/${name}.html`) : at('../toms-propel.html'); fs.writeFileSync(out, h); console.log(path.relative(process.cwd(), out), (h.length / 1024).toFixed(0) + ' KB');
