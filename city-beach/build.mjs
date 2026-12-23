/* npm install, then: node build.mjs   ->  ../city-beach.html (one file, nothing loaded from outside) */
import { build } from 'esbuild'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url)), at = f => path.join(here, f), read = f => fs.readFileSync(at(f), 'utf8').trim();
const r = await build({ entryPoints: [at('page.js')], bundle: true, minify: true, write: false, format: 'iife', legalComments: 'none', logLevel: 'warning' });
const put = (h, k, v) => { if (!h.includes(k)) throw new Error('missing ' + k); return h.split(k).join(v); };
let h = fs.readFileSync(at('page.html'), 'utf8');
h = put(h, '/*FONTS*/', read('fonts/fonts.css'));
h = put(h, '/*JS*/', `/* Includes three.js. ${read('node_modules/three/LICENSE').replace(/\*\//g, '')} */\n` + r.outputFiles[0].text.replace(/<\/script/g, '<\\/script').trim());
fs.writeFileSync(at('../city-beach.html'), h); console.log('city-beach.html', (h.length / 1024).toFixed(0) + ' KB');
