// The flashcard deck: one card at a time, built from the questions listed on the page. "Ask me again" puts the card at
// the back of the deck; "Got it" takes it out. Without this script the list still works on its own.
(() => {
  const el = document.querySelector('[data-deck]'); if (!el) return;
  const $ = (k) => el.querySelector(`[data-${k}]`);
  const all = [...document.querySelectorAll('[data-card]')].map((d) => [d.querySelector('summary').textContent, d.querySelector('p').textContent]);
  let deck, back;
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const show = () => {
    const done = !deck.length;
    $('count').textContent = done ? `All ${all.length} done` : `${all.length - deck.length} of ${all.length} done`;
    $('side').textContent = done ? 'Finished' : back ? 'Answer' : 'Question';
    $('words').textContent = done ? 'You got every card. Tap to shuffle and start again.' : deck[0][back ? 1 : 0];
    $('flip').classList.toggle('back', back && !done);
    $('again').disabled = $('got').disabled = done;
  };
  const start = () => { deck = shuffle([...all]); back = false; show(); };
  $('flip').addEventListener('click', () => { if (!deck.length) return start(); back = !back; show(); });
  $('again').addEventListener('click', () => { deck.push(deck.shift()); back = false; show(); });
  $('got').addEventListener('click', () => { deck.shift(); back = false; show(); });
  el.hidden = false; start();
})();
