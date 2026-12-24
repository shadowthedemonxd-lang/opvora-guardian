// The main card leans a little toward the pointer (or with an Android phone) and light runs along its engraved lines.
// It is the only thing on the page that does this. Touch, keyboard and reduced motion lose nothing.
import { reduceMotion } from '../shared.js';

const clamp = (n) => Math.max(-1, Math.min(1, n));

export function startDepth({ card, onScroll }) {
  const at = { x: 0, y: 0 }, to = { x: 0, y: 0 }, inner = card.querySelector('.pay__in'), light = card.querySelector('.pay__lines i');
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches; // moving the light repaints the engraving: too much for a phone
  let running = false, last = 0;
  function frame(ms) {
    const k = 1 - Math.exp(-Math.min(0.05, (ms - last) / 1000) * 8); last = ms;
    at.x += (to.x - at.x) * k; at.y += (to.y - at.y) * k;
    inner.style.transform = `perspective(900px) rotateX(${(-at.y * 5).toFixed(2)}deg) rotateY(${(at.x * 7).toFixed(2)}deg)`;
    if (fine) light.style.transform = `translate(${(at.x * 26).toFixed(1)}%, ${(at.y * 14).toFixed(1)}%)`;
    if (Math.abs(to.x - at.x) + Math.abs(to.y - at.y) > 0.003) requestAnimationFrame(frame); else running = false;
  }
  const wake = () => { if (!running && !reduceMotion() && card.offsetParent) { running = true; last = performance.now(); requestAnimationFrame(frame); } };

  if (fine) {
    addEventListener('pointermove', (e) => { const b = card.getBoundingClientRect(); to.x = clamp((e.clientX - b.left - b.width / 2) / (innerWidth / 2)); to.y = clamp((e.clientY - b.top - b.height / 2) / (innerHeight / 2)); wake(); }, { passive: true });
  } else {
    // phones that report their tilt without asking (Android). iPhones would show a permission question, so they just don't get it.
    let rest = null;
    addEventListener('deviceorientation', (e) => {
      if (e.gamma == null) return;
      rest ??= { g: e.gamma, b: e.beta };
      rest.g += (e.gamma - rest.g) * 0.01; rest.b += (e.beta - rest.b) * 0.01; // however the phone is held becomes "straight"
      const x = clamp((e.gamma - rest.g) / 22), y = clamp((e.beta - rest.b) / 22);
      if (Math.abs(x - to.x) + Math.abs(y - to.y) < 0.03) return; // a hand is never perfectly still: don't redraw for that
      to.x = x; to.y = y; wake();
    });
  }
  const scrolled = () => onScroll(Math.min(1.5, scrollY / innerHeight));
  addEventListener('scroll', scrolled, { passive: true });
  scrolled();
}
