// Builds the study guides into docs/study/: the hub, one page per entry in study/pages.cjs, and their images.
// Guide text is study/<slug>.html, where <!--FIG name--> is replaced by the guide's diagram. The diagrams come from
// tools/diagrams.cjs. tools/build_site.cjs runs this, so there is normally no need to call it by hand.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), out = path.join(root, 'docs', 'study');
const { navHtml, footHtml, fontLinks, SITE, SITE_NAME } = require('./nav.cjs');
const { esc } = require('./films.cjs');
const { lastmod, studyFiles } = require('./sitemap.cjs');
const { hub, pages, SOURCES } = require('../study/pages.cjs');
const CSS = '20261222', URL = `${SITE}study/`;
const json = (o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;
const ORG = { '@type': 'Organization', '@id': `${SITE}#org`, name: SITE_NAME, url: SITE, logo: `${SITE}icon.png` };
const crumbs = (items) => ({ '@type': 'BreadcrumbList', itemListElement: items.map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })) });
const HOME = ['The flagellar motor', SITE], HUB = ['Study', URL];

function page({ title, desc, url, og, R, type, body, ld, script = '' }) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="robots" content="index, follow, max-image-preview:large">
<link rel="canonical" href="${url}">
<meta property="og:site_name" content="${esc(SITE_NAME)}">
<meta property="og:type" content="${type}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${URL}img/og-${og}.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#0b0b0f">
<link rel="icon" href="${R}icon.png">
<link rel="apple-touch-icon" href="${R}icon.png">
${fontLinks(R)}
<link rel="stylesheet" href="${R}study/study.css?v=${CSS}">
<link rel="stylesheet" href="${R}nav.css?v=20261222">
${json({ '@context': 'https://schema.org', '@graph': ld })}
</head>
<body>
${navHtml(R, 'study')}<main>
${body}
</main>
${footHtml(R)}${script}</body>
</html>
`;
}
const trail = (R, here) => `<nav class="crumbs mono" aria-label="Breadcrumb"><a href="${R}">Home</a> <span aria-hidden="true">/</span> ${here ? `<a href="${R}study/">Study</a> <span aria-hidden="true">/</span> <span aria-current="page">${esc(here)}</span>` : '<span aria-current="page">Study</span>'}</nav>`;
const cards = (list, R) => `<ul class="guides">${list.map((p) => `<li><a href="${R}study/${p.slug}/"><img src="${R}study/img/og-${p.slug}.jpg" alt="" width="1200" height="630" loading="lazy"><b>${esc(p.nav)}</b><span>${esc(p.blurb)}</span></a></li>`).join('')}</ul>`;
const figure = (p) => `<figure class="diagram"><a href="../img/${p.img}.png"><img src="../img/${p.img}.webp" srcset="../img/${p.img}-900.webp 900w, ../img/${p.img}.webp ${p.w}w" sizes="(max-width: 1000px) 94vw, 920px" alt="${esc(p.alt)}" width="${p.w}" height="${p.h}" fetchpriority="high"></a>
<figcaption>${esc(p.cap)} <a href="../img/${p.img}.png" download>Download the diagram (PNG)</a>, or tap it to enlarge. Free to use; please credit FLAGELLANS.</figcaption></figure>`;
const deck = (list) => {
  const topics = [...new Set(list.map(([t]) => t))];
  return `<p class="answer">Twenty-four questions on bacterial flagella, from the filament to chemotaxis. Try to answer each one before you turn it over. The full list is below the cards.</p>
<div class="deck" data-deck hidden><p class="mono" data-count aria-live="polite"></p>
<button type="button" class="flash" data-flip><span class="mono" data-side>Question</span><span class="words" data-words aria-live="polite"></span><span class="mono turn">Tap to turn over</span></button>
<div class="deck-row"><button type="button" class="pill" data-again>Ask me again</button><button type="button" class="pill gold" data-got>Got it</button></div></div>
${topics.map((t) => `<h2>${esc(t)}</h2>\n${list.filter(([x]) => x === t).map(([, q, a]) => `<details data-card><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('\n')}`).join('\n')}`;
};

module.exports = function buildStudy() {
  fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
  fs.cpSync(path.join(root, 'study', 'img'), path.join(out, 'img'), { recursive: true });
  for (const f of ['study.css', 'cards.js']) fs.copyFileSync(path.join(root, 'study', f), path.join(out, f));
  const quiz = JSON.parse(fs.readFileSync(path.join(root, 'study', 'flashcards.json'), 'utf8'));
  for (const p of pages) {
    const url = `${URL}${p.slug}/`, R = '../../', about = p.about.map((name) => ({ '@type': 'Thing', name }));
    const src = p.cards ? deck(quiz) : fs.readFileSync(path.join(root, 'study', `${p.slug}.html`), 'utf8').trim().replace(/<!--FIG [\w-]+-->/, () => figure(p));
    const refs = p.sources.map((k) => SOURCES[k]).map(([who, t, href, where]) => `<li>${esc(who)} <a href="${esc(href)}">${esc(t)}</a>. <i>${esc(where)}</i>.</li>`).join('\n');
    const common = { '@id': `${url}#page`, name: p.h1, description: p.desc, url, inLanguage: 'en', isAccessibleForFree: true, about, isPartOf: { '@id': `${SITE}#website` }, publisher: { '@id': ORG['@id'] },
      educationalLevel: ['High school', 'Undergraduate'], image: `${URL}img/${p.img ? `${p.img}.png` : `og-${p.slug}.jpg`}`, datePublished: p.date, dateModified: [lastmod(...studyFiles(p)), p.date].sort().pop() };
    // flashcards use Google's "Education Q&A" markup; the guides are articles
    const main = p.cards
      ? { '@type': 'Quiz', ...common, learningResourceType: 'Flashcards', educationalAlignment: [{ '@type': 'AlignmentObject', alignmentType: 'educationalSubject', targetName: 'Biology' }],
        hasPart: quiz.map(([, q, a]) => ({ '@type': 'Question', eduQuestionType: 'Flashcard', text: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }
      : { '@type': ['Article', 'LearningResource'], ...common, headline: p.h1, author: { '@id': ORG['@id'] }, learningResourceType: 'Study guide', mainEntityOfPage: url, citation: p.sources.map((k) => SOURCES[k][2]) };
    const body = `<article>
${trail(R, p.nav)}
<h1>${esc(p.h1)}</h1>
${src}
${refs ? `<section class="refs"><h2>Sources</h2><ul>\n${refs}\n</ul></section>` : ''}
</article>
<section class="next"><h2>Keep studying</h2>
${cards(pages.filter((o) => o !== p), R)}
<p class="tryit"><a class="pill" href="${R}">The flagellar motor in 3D</a> <a class="pill" href="${R}play/">Play the free game</a></p></section>`;
    fs.mkdirSync(path.join(out, p.slug), { recursive: true });
    fs.writeFileSync(path.join(out, p.slug, 'index.html'), page({ title: `${p.title} | FLAGELLANS`, desc: p.desc, url, og: p.slug, R, type: 'article', body,
      ld: [main, ORG, crumbs([HOME, HUB, [p.nav, url]])], script: p.cards ? `<script src="${R}study/cards.js?v=${CSS}" defer></script>\n` : '' }));
  }
  const body = `${trail('../')}
<h1>${esc(hub.h1)}</h1>
<p class="answer">${esc(hub.lede)}</p>
${cards(pages, '../')}
<section class="next"><h2>See the motor itself</h2>
<p>The guides cover what most courses ask. To see how the bacterial flagellar motor works, turn it, cut it open and reverse it in the interactive 3D model.</p>
<p class="tryit"><a class="pill gold" href="../#explore">Take it apart in 3D</a> <a class="pill" href="../films/">Watch the animation</a> <a class="pill" href="../play/">Play the free game</a></p></section>`;
  fs.writeFileSync(path.join(out, 'index.html'), page({ title: `${hub.title} | FLAGELLANS`, desc: hub.desc, url: URL, og: 'study', R: '../', type: 'website', body,
    ld: [{ '@type': 'CollectionPage', '@id': `${URL}#page`, name: hub.h1, description: hub.desc, url: URL, inLanguage: 'en', isPartOf: { '@id': `${SITE}#website` },
      hasPart: pages.map((p) => ({ '@type': p.cards ? 'Quiz' : 'LearningResource', name: p.h1, url: `${URL}${p.slug}/` })) }, ORG, crumbs([HOME, HUB])] }));
  console.log('study:', pages.map((p) => p.slug).join(' '));
};
// the main page's "Studying for a class?" section
module.exports.teaser = () => `<section class="study-teaser" id="study" aria-labelledby="study-h">
  <p class="chap mono">For class</p>
  <h2 id="study-h">Studying flagella?</h2>
  <p>Short guides with labelled diagrams, tables and questions to test yourself.</p>
  <ul>${pages.map((p) => `<li><a href="study/${p.slug}/"><b>${esc(p.nav)}</b><span>${esc(p.blurb)}</span></a></li>`).join('')}</ul>
</section>`;
if (require.main === module) module.exports();
