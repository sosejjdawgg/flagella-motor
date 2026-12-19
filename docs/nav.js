// Site nav: closes the phone menu on a link tap, outside tap or Escape, and lights the chapter you are reading.
(() => {
  const menu = document.querySelector('.snav-menu');
  if (menu) {
    menu.addEventListener('click', (e) => { if (e.target.closest('a')) menu.open = false; });
    document.addEventListener('click', (e) => { if (menu.open && !menu.contains(e.target)) menu.open = false; });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && menu.open) { menu.open = false; menu.querySelector('summary').focus(); } });
  }
  const links = [...document.querySelectorAll('.snav-sections a[href^="#"]')];
  const targets = links.map((a) => document.getElementById(a.getAttribute('href').slice(1))).filter(Boolean);
  if (!targets.length || !('IntersectionObserver' in window)) return;
  const seen = new Map();
  const io = new IntersectionObserver((es) => {
    for (const e of es) seen.set(e.target.id, e.isIntersecting);
    const id = targets.map((t) => t.id).find((i) => seen.get(i));
    for (const a of links) {
      const on = a.getAttribute('href') === '#' + id;
      if (on !== a.classList.contains('on')) {
        a.classList.toggle('on', on);
        // bring the lit chip into view by scrolling the chip row sideways only. (scrollIntoView here also scrolled
        // the page: on phones it yanked the reader back at every section boundary.)
        if (on) { const row = a.parentElement, l = a.offsetLeft - row.offsetLeft, r = l + a.offsetWidth;
          if (l < row.scrollLeft || r > row.scrollLeft + row.clientWidth) row.scrollTo({ left: Math.max(0, l - 16), behavior: 'smooth' }); }
      }
    }
  }, { rootMargin: '-30% 0px -60% 0px' });
  targets.forEach((t) => io.observe(t));
})();
