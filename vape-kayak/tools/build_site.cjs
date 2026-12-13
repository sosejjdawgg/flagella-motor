// Builds the GitHub Pages site in docs/ (the hand-written pages are docs/index.html, style.css, site.js).
// This script refreshes everything generated around them:
//   - docs/play/index.html: the public single-file game (no River: that track isn't ours to share)
//   - art, PICO-8 images, downloads, the favicon and social image
//   - the trailers, re-encoded small enough for a webpage, with poster frames
// Screenshots and sprites come from tools/site_capture.cjs.
//   node tools/build_site.cjs
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const root = path.resolve(__dirname, '..'), docs = path.join(root, '..', 'docs', 'vape-kayak');
const mk = (d) => fs.mkdirSync(path.join(docs, d), { recursive: true });
const cp = (from, to) => { fs.copyFileSync(path.join(root, from), path.join(docs, to)); console.log('  ' + to); };
for (const d of ['play', 'media/art', 'media/pico8', 'media/video', 'downloads']) mk(d);

console.log('game (public build)');
execFileSync('node', [path.join(root, 'tools', 'bundle.cjs'), '--itch'], { stdio: 'inherit' });
execFileSync('python3', ['-c', "import zipfile,sys\nopen(sys.argv[2],'wb').write(zipfile.ZipFile(sys.argv[1]).read('index.html'))", path.join(root, 'marketing', 'vape-kayak-itch.zip'), path.join(docs, 'play', 'index.html')]);
console.log('  play/index.html');

console.log('art');
cp('marketing/art/key-art-vape-cloud.jpg', 'media/art/key-art-vape-cloud.jpg');
cp('marketing/art/key-art-portrait.jpg', 'media/art/key-art-portrait.jpg');
// the landing page's Angie: phone-camera originals re-encoded to web JPEGs
for (const [src, name] of [['marketing/art/key-art-holding-vape.jpg', 'key-art-holding-vape'], ['marketing/art/key-art-square-logo.png', 'key-art-square-logo']]) {
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', path.join(root, src), '-vf', "scale='min(1200,iw)':-2", '-q:v', '4', path.join(docs, 'media/art', name + '.jpg')]);
  console.log('  media/art/' + name + '.jpg');
}
cp('marketing/social-1200x630.png', 'media/og.png');
cp('icon.png', 'favicon.png');
for (const f of ['gameplay-canal.gif', 'gameplay-jungle-horde.gif', 'handheld-mockup.png', 'boxart-512.png', 'cart-label.png'])
  cp('marketing/pico8/' + f, 'media/pico8/' + f);

console.log('downloads');
cp('marketing/vapekayak-portmaster.zip', 'downloads/vapekayak-portmaster.zip');
cp('marketing/vape-kayak-itch.zip', 'downloads/vape-kayak-web.zip');
cp('pico8/vape-kayak.p8', 'downloads/vape-kayak.p8');

console.log('trailers (web-sized)');
for (const [src, name, poster] of [['marketing/trailer-upgrades/vape-kayak-upgrades-trailer.mp4', 'upgrades', 28.5], ['marketing/trailer/vape-kayak-shorts-trailer.mp4', 'shorts', 14]]) {
  const out = path.join(docs, 'media/video', name + '.mp4');
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', path.join(root, src), '-vf', 'scale=540:960:flags=neighbor', '-c:v', 'libx264', '-crf', '27', '-preset', 'slow',
    '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart', out]);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(poster), '-i', out, '-frames:v', '1', '-q:v', '3', path.join(docs, 'media/video', name + '.jpg')]);
  console.log('  media/video/' + name + '.mp4', (fs.statSync(out).size / 1048576).toFixed(1) + ' MB');
}
// the landing's silent attract loop: six seconds of the upgrades trailer at its loudest
const att = path.join(docs, 'media/video/attract.mp4');
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', '26', '-t', '6', '-i', path.join(root, 'marketing/trailer-upgrades/vape-kayak-upgrades-trailer.mp4'), '-an',
  '-vf', 'scale=360:640:flags=neighbor', '-c:v', 'libx264', '-crf', '26', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', att]);
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', '2', '-i', att, '-frames:v', '1', '-q:v', '3', path.join(docs, 'media/video/attract.jpg')]);
console.log('  media/video/attract.mp4', (fs.statSync(att).size / 1048576).toFixed(1) + ' MB');
fs.writeFileSync(path.join(docs, '.nojekyll'), '');
console.log('done: docs/ is ready for GitHub Pages (Settings > Pages > Deploy from a branch > /docs)');
