// Search and share metadata for the main page: the <head> block (title, description, canonical, Open Graph,
// Twitter, JSON-LD) and the visible FAQ, whose questions also go into FAQPage structured data.
// Keep FAQ answers consistent with the page's own text and its "In numbers" section.
const { SITE, SITE_NAME, TAGLINE, REPO } = require('./nav.cjs');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const ld = (o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;

const TITLE = 'FLAGELLANS: Study and Play · Bacterial flagellar motor in 3D';
const DESC = 'The #1 website for interactive flagellar study: take the bacterial flagellar motor apart in live 3D (rotor, stators, switch, assembly), then play the free game.';
const IMG = `${SITE}og.png`;
const KEYWORDS = ['bacterial flagellar motor', 'flagellar motor', 'bacterial flagellum', 'flagella', 'flagellum structure', 'interactive 3D model',
  'MotA MotB stator', 'C ring', 'CheY switch', 'flagellar assembly', 'molecular machine', 'E. coli swimming', 'microbiology', 'biology game'];

const FAQ = [
  ['What is the bacterial flagellar motor?', 'A rotary engine about 45 nanometres across, built into the cell envelope of many bacteria. It turns a long helical filament, the flagellum, like a propeller so the cell can swim. It is made of about two dozen kinds of protein, and about 50 genes are needed to build and run it.'],
  ['Who discovered the bacterial flagellar motor?', 'Antonie van Leeuwenhoek first saw bacteria swimming in the 1670s, and Christian Gottfried Ehrenberg saw flagella in the 1830s. In 1971 DePamphilis and Adler isolated the motor\'s base, a rod and rings. In 1973 Howard Berg and Robert Anderson proposed that the flagellum rotates, and in 1974 Michael Silverman and Melvin Simon proved it by tethering cells by one flagellum and watching the cell body spin. In 1977 Manson, Berg, Harold and colleagues showed it runs on a flow of protons.'],
  ['What powers the flagellar motor?', 'A flow of ions across the inner membrane. In E. coli it runs on protons: the cell keeps more protons outside than inside, and each stator is a gated channel for that flow. Roughly 1,200 protons were counted through the motor for every turn in Streptococcus. Some marine bacteria, such as Vibrio, run on sodium ions instead.'],
  ['How fast does the flagellar motor spin?', 'About 100 turns per second in E. coli. Sodium-driven Vibrio motors reach 1,700 turns per second, the fastest rotation measured in any molecular motor.'],
  ['How does the flagellar motor change direction?', 'A signalling protein, CheY, is phosphorylated when the cell senses things getting worse. CheY-P binds FliM and FliN on the C ring, and the whole C ring changes shape so its FliG teeth meet the stators from the other side. The stators keep turning the same way; only where the teeth meet changes, so the rotor reverses.'],
  ['What are the stators made of?', 'Each stator is a ring of five MotA proteins wrapped around two MotB. Protons passing through the interface ratchet the MotA ring around the MotB axle, and MotA meshes with FliG on the rim of the C ring, like one gear driving another. E. coli has 11 or more stators; Campylobacter has 17.'],
  ['How is the bacterial flagellum built?', 'From the inside out. The MS ring and export gate form first in the inner membrane, then the C ring beneath them. The export gate then pushes new parts up the hollow core of what is already built, and they are added at the far end: rod, rings, hook and finally about 20,000 flagellin subunits in the filament.'],
  ['Is this site free to use?', 'Yes. Everything here is open source, free and available for anyone to use: the 3D models, the code, the videos, the music and the game. If you use it commercially, please credit FLAGELLANS: Study and Play.'],
];

function head() {
  const graph = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebSite', '@id': `${SITE}#website`, url: SITE, name: SITE_NAME, alternateName: ['FLAGELLANS', 'Flagellans Study and Play', 'Flagella'],
        description: TAGLINE, inLanguage: 'en', publisher: { '@id': `${SITE}#org` } },
      { '@type': 'Organization', '@id': `${SITE}#org`, name: SITE_NAME, url: SITE, logo: `${SITE}icon.png`, sameAs: [REPO] },
      { '@type': ['WebPage', 'LearningResource'], '@id': `${SITE}#page`, url: SITE, name: TITLE, description: DESC, isPartOf: { '@id': `${SITE}#website` },
        primaryImageOfPage: IMG, inLanguage: 'en', isAccessibleForFree: true,
        learningResourceType: ['Interactive 3D model', 'Article', 'Video', 'Game'], educationalLevel: ['High school', 'Undergraduate'],
        teaches: ['Structure of the bacterial flagellar motor', 'How the stator converts proton flow into rotation', 'How the motor switches direction', 'How the flagellum assembles'],
        about: [{ '@type': 'Thing', name: 'Bacterial flagellum', sameAs: 'https://en.wikipedia.org/wiki/Flagellum' }, { '@type': 'Thing', name: 'Molecular motor', sameAs: 'https://en.wikipedia.org/wiki/Molecular_motor' }],
        keywords: KEYWORDS.join(', ') },
      { '@type': 'FAQPage', '@id': `${SITE}#faq`, mainEntity: FAQ.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
    ],
  };
  return `<title>${esc(TITLE)}</title>
<meta name="description" content="${esc(DESC)}">
<meta name="keywords" content="${esc(KEYWORDS.join(', '))}">
<meta name="robots" content="index, follow, max-image-preview:large">
<link rel="canonical" href="${SITE}">
<meta property="og:site_name" content="${esc(SITE_NAME)}">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(SITE_NAME)}: the bacterial flagellar motor in interactive 3D">
<meta property="og:description" content="${esc(DESC)}">
<meta property="og:url" content="${SITE}">
<meta property="og:image" content="${IMG}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="The bacterial flagellar motor, drawn sphere by sphere">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(SITE_NAME)}">
<meta name="twitter:description" content="${esc(DESC)}">
<meta name="twitter:image" content="${IMG}">
<link rel="apple-touch-icon" href="icon.png">
${ld(graph)}
`;
}

function faq() {
  return `<section class="prose faq" id="faq" aria-labelledby="faq-h">
  <h2 id="faq-h">Questions about the flagellar motor</h2>
${FAQ.map(([q, a]) => `  <details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('\n')}
</section>`;
}

module.exports = { head, faq };
