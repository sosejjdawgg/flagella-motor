// Checks the built site: node tools/seo_check.cjs. Every page in the sitemap must exist, have one <h1>, a unique title and
// description of a sensible length, the right canonical, a share image, valid JSON-LD and alt text; every internal link,
// anchor and file on every page must resolve. Prints the problems and exits 1 if there are any.
const fs = require('fs'), path = require('path');
const { SITE } = require('./nav.cjs');
const docs = path.join(__dirname, '..', 'docs'), problems = [], seen = { title: new Map(), desc: new Map() };
const bad = (page, msg) => problems.push(`${page || '/'}: ${msg}`);
const un = (s) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const read = (rel) => fs.readFileSync(path.join(docs, rel), 'utf8');
const fileOf = (rel) => (rel === '' || rel.endsWith('/') ? `${rel}index.html` : rel);
const exists = (rel) => { const f = path.join(docs, fileOf(rel)); return fs.existsSync(f) && fs.statSync(f).isFile(); };
const sitemap = read('sitemap.xml'), pages = [...sitemap.matchAll(/<url><loc>(.*?)<\/loc>/g)].map((m) => m[1].slice(SITE.length));
for (const m of sitemap.matchAll(/<(?:image:loc|video:thumbnail_loc|video:content_loc)>(.*?)</g)) if (!exists(m[1].slice(SITE.length))) bad('sitemap.xml', `missing ${m[1]}`);

for (const rel of pages) {
  if (!exists(rel)) { bad(rel, 'in the sitemap but not built'); continue; }
  const html = read(fileOf(rel)), attr = (re) => { const m = html.match(re); return m ? un(m[1]) : null; };
  const title = attr(/<title>(.*?)<\/title>/), desc = attr(/<meta name="description" content="(.*?)"/), game = rel === 'play/';
  for (const [k, v, lo, hi] of [['title', title, 20, 75], ['desc', desc, 70, 165]]) {
    if (!v) { bad(rel, `no ${k}`); continue; }
    if (v.length < lo || v.length > hi) bad(rel, `${k} is ${v.length} characters`);
    if (seen[k].has(v)) bad(rel, `same ${k} as ${seen[k].get(v) || '/'}`); seen[k].set(v, rel);
  }
  if (attr(/<link rel="canonical" href="(.*?)"/) !== SITE + rel) bad(rel, 'wrong canonical');
  if (/<meta name="robots" content="[^"]*noindex/.test(html)) bad(rel, 'noindex, but in the sitemap');
  const h1 = (html.match(/<h1[\s>]/g) || []).length; if (!game && h1 !== 1) bad(rel, `${h1} h1 headings`);
  const og = attr(/<meta property="og:image" content="(.*?)"/); if (!og || !exists(og.slice(SITE.length))) bad(rel, 'no share image');
  for (const m of html.matchAll(/<img\b[^>]*>/g)) if (!/\balt="/.test(m[0])) bad(rel, `no alt: ${m[0].slice(0, 80)}`);
  const lds = [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)]; if (!lds.length && rel !== 'music/') bad(rel, 'no structured data');
  for (const [, t] of lds) {
    try { JSON.stringify(JSON.parse(t), (k, v) => { if (typeof v === 'string' && v.startsWith(SITE) && !exists(v.slice(SITE.length).split('#')[0])) bad(rel, `structured data points at a missing file: ${v}`); return v; }); } catch (e) { bad(rel, `JSON-LD: ${e.message}`); }
  }
  if (game) continue;                                                     // one bundled file: no links to follow
  const markup = html.replace(/<script\b.*?<\/script>/gs, (s) => s.slice(0, s.indexOf('>') + 1));
  for (const m of markup.matchAll(/\s(?:href|src|srcset|poster)="([^"]*)"/g)) for (const ref of m[0].startsWith(' srcset') ? m[1].split(',').map((x) => x.trim().split(' ')[0]) : [m[1]]) {
    const u = new URL(un(ref), SITE + rel); if (!u.href.startsWith(SITE)) continue;
    const to = decodeURIComponent(u.href.slice(SITE.length).split(/[?#]/)[0]);
    if (!exists(to)) bad(rel, `broken link ${ref}`);
    else if (u.hash.length > 1 && fileOf(to).endsWith('.html') && !read(fileOf(to)).includes(`id="${u.hash.slice(1)}"`)) bad(rel, `no such anchor ${ref}`);
  }
}
console.log(`${pages.length} pages checked`); console.log(problems.length ? problems.join('\n') : 'problems: none');
process.exitCode = problems.length ? 1 : 0;
