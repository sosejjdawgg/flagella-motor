// Builds the Flagella site into docs/ (GitHub Pages serves docs/ from the `website` branch at the site root).
// Sources: site/ (pages), src/mol.js + config.js (the live renderer), flagella.html (the game, at play/).
// Run `node tools/bundle.cjs` first so the game is current. docs/vape-kayak/ (the old side project) is left alone.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), out = path.join(root, 'docs');
for (const d of ['js', 'play']) { fs.rmSync(path.join(out, d), { recursive: true, force: true }); fs.mkdirSync(path.join(out, d), { recursive: true }); }
for (const f of fs.readdirSync(path.join(root, 'site'))) fs.copyFileSync(path.join(root, 'site', f), path.join(out, f));
for (const f of ['mol.js', 'config.js']) fs.copyFileSync(path.join(root, 'src', f), path.join(out, 'js', f));
fs.copyFileSync(path.join(root, 'icon.png'), path.join(out, 'icon.png'));
fs.copyFileSync(path.join(root, 'icon.png'), path.join(out, 'play', 'icon.png'));
fs.copyFileSync(path.join(root, 'flagella.html'), path.join(out, 'play', 'index.html'));
// the game checks this on load (uncached) and swaps itself for the new build if the browser served an old copy
fs.copyFileSync(path.join(root, 'dist-version.json'), path.join(out, 'play', 'version.json'));
fs.writeFileSync(path.join(out, '.nojekyll'), '');
console.log('built', path.relative(process.cwd(), out), fs.readdirSync(out).join(' '));
