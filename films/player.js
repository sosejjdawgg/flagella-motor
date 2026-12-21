// The primary video player: the poster button starts it, and any [data-t] button jumps to that second.
// The part on screen is marked in the list ([data-t].on) while the video plays.
(() => {
  const box = document.querySelector('.fplayer');
  if (!box) return;
  const v = box.querySelector('video'), cover = box.querySelector('.fcover');
  const marks = [...document.querySelectorAll('[data-t]')];
  const start = () => { v.play().catch(() => {}); };
  v.addEventListener('play', () => { if (cover.contains(document.activeElement)) v.focus({ preventScroll: true }); cover.hidden = true; });
  cover.addEventListener('click', start);
  marks.forEach((b) => b.addEventListener('click', () => {
    const t = +b.dataset.t;
    if (v.readyState) v.currentTime = t;
    else v.addEventListener('loadedmetadata', () => { v.currentTime = t; }, { once: true });
    start();
    const r = box.getBoundingClientRect();
    if (r.top < 0 || r.bottom > innerHeight) box.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }));
  if (marks.length) v.addEventListener('timeupdate', () => {
    const now = marks.filter((b) => +b.dataset.t <= v.currentTime + 0.05).pop();
    const over = v.currentTime > +(marks[0].closest('[data-end]')?.dataset.end || Infinity);
    marks.forEach((b) => b.classList.toggle('on', b === now && !over));
  });
})();
