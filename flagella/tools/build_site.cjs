// Builds the Flagella site into docs/flagella/ (served by GitHub Pages at /flagella/).
// Sources: flagella/site/ (pages), flagella/src/mol.js + config.js (the live renderer), flagella/flagella.html (the game).
// Run `node flagella/tools/bundle.cjs` first so the game is current.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), out = path.join(root, '..', 'docs', 'flagella');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.join(out, 'js'), { recursive: true }); fs.mkdirSync(path.join(out, 'play'), { recursive: true });
for (const f of fs.readdirSync(path.join(root, 'site'))) fs.copyFileSync(path.join(root, 'site', f), path.join(out, f));
for (const f of ['mol.js', 'config.js']) fs.copyFileSync(path.join(root, 'src', f), path.join(out, 'js', f));
fs.copyFileSync(path.join(root, 'icon.png'), path.join(out, 'icon.png'));
fs.copyFileSync(path.join(root, 'icon.png'), path.join(out, 'play', 'icon.png'));
fs.copyFileSync(path.join(root, 'flagella.html'), path.join(out, 'play', 'index.html'));
console.log('built', path.relative(process.cwd(), out), fs.readdirSync(out).join(' '));
