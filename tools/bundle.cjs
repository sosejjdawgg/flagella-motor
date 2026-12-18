// Builds Flagella into one HTML file with no dependencies: flagella/flagella.html
// Each module is embedded as a data: URL and wired up with an import map, the music as data: URLs.
//   node flagella/tools/bundle.cjs
const fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..');
const mods = ['config', 'mol', 'gfx', 'platform', 'score', 'music', 'game', 'boss', 'dev', 'lab', 'render', 'main'];
const imports = {};
for (const m of mods) {
  const src = fs.readFileSync(path.join(root, 'src', m + '.js'), 'utf8').replace(/from '\.\/(\w+)\.js'/g, "from 'fl/$1'");
  imports['fl/' + m] = 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
}
const iconFile = path.join(root, 'icon.png');
const icon = fs.existsSync(iconFile) ? 'data:image/png;base64,' + fs.readFileSync(iconFile).toString('base64') : '';
const music = {};
for (const k of ['ufo', 'arab']) music[k] = 'data:audio/mpeg;base64,' + fs.readFileSync(path.join(root, 'music', k + '.mp3')).toString('base64');
// a build id from the game's code, so a page loaded from a stale browser cache can notice and fetch the new build
const build = require('crypto').createHash('sha1').update(JSON.stringify(imports)).digest('hex').slice(0, 10);
const freshness = `<script>window.__BUILD='${build}';(function(){try{if(!/^https?:/.test(location.protocol))return;` +
  `fetch('version.json',{cache:'no-store'}).then(function(r){return r.ok?r.json():null}).then(function(v){` +
  `if(v&&v.build&&v.build!==window.__BUILD&&sessionStorage.getItem('flagella.fresh')!==v.build){sessionStorage.setItem('flagella.fresh',v.build);` +
  `location.replace(location.pathname+'?v='+v.build+location.hash)}}).catch(function(){})}catch(e){}})()</script>`;
let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
html = html.replace(/href="icon\.png"/g, `href="${icon}"`)
  .replace('<script type="module" src="src/main.js"></script>',
    () => `${freshness}\n<script>window.__MUSIC=${JSON.stringify(music)};window.__NO_OPENER=true</script>\n<script type="importmap">${JSON.stringify({ imports })}</script>\n<script type="module">import 'fl/main';</script>`);
fs.writeFileSync(path.join(root, 'flagella.html'), html);
fs.writeFileSync(path.join(root, 'dist-version.json'), JSON.stringify({ build }) + '\n');
console.log('flagella.html', (html.length / 1024).toFixed(1) + ' KB', 'build ' + build);
