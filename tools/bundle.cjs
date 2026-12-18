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
let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
html = html.replace(/href="icon\.png"/g, `href="${icon}"`)
  .replace('<script type="module" src="src/main.js"></script>',
    () => `<script>window.__MUSIC=${JSON.stringify(music)};window.__NO_OPENER=true</script>\n<script type="importmap">${JSON.stringify({ imports })}</script>\n<script type="module">import 'fl/main';</script>`);
fs.writeFileSync(path.join(root, 'flagella.html'), html);
console.log('flagella.html', (html.length / 1024).toFixed(1) + ' KB');
