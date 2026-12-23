// Depth: nothing sits on one flat sheet. Layers drift by their distance as the pointer (or an Android phone) moves, tiles lean
// toward the pointer with their icon and text floating above the glass, and light follows the pointer across buttons.
// Pure decoration: touch, keyboard and reduced motion lose nothing.
import { reduceMotion } from '../shared.js';

const EASE = 7; // how fast a layer catches up (per second); no overshoot
const clamp = (n) => Math.max(-1, Math.min(1, n));

export function startDepth({ onScroll }) {
  const at = { x: 0, y: 0 }, to = { x: 0, y: 0 }, leaning = new Map(); // leaning: tile → { x, y, tx, ty }
  let running = false, last = 0;

  function frame(ms) {
    const k = 1 - Math.exp(-Math.min(0.05, (ms - last) / 1000) * EASE); last = ms;
    at.x += (to.x - at.x) * k; at.y += (to.y - at.y) * k;
    let moving = Math.abs(to.x - at.x) + Math.abs(to.y - at.y) > 0.002;
    // `translate` is its own property, so entrance and press transforms keep working. Each layer is set directly: no inherited variables to recalculate.
    for (const el of document.querySelectorAll('[data-depth]')) if (el.offsetParent) { const d = Number(el.dataset.depth); el.style.translate = `${(-at.x * d).toFixed(2)}px ${(-at.y * d * 0.6).toFixed(2)}px`; }
    for (const [el, s] of leaning) {
      s.x += (s.tx - s.x) * k * 1.6; s.y += (s.ty - s.y) * k * 1.6;
      el.style.setProperty('--ry', `${(s.x * 11).toFixed(2)}deg`); el.style.setProperty('--rx', `${(-s.y * 11).toFixed(2)}deg`);
      if (Math.abs(s.tx - s.x) + Math.abs(s.ty - s.y) > 0.004) moving = true;
      else if (!s.tx && !s.ty) { el.style.removeProperty('--ry'); el.style.removeProperty('--rx'); leaning.delete(el); }
    }
    if (moving) requestAnimationFrame(frame); else running = false;
  }
  const wake = () => { if (!running && !reduceMotion()) { running = true; last = performance.now(); requestAnimationFrame(frame); } };

  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    let over = null;
    addEventListener('pointermove', (e) => {
      const lit = e.target.closest?.('.go, .btn, .tile, [data-tilt]');
      if (lit) { const b = lit.getBoundingClientRect(); lit.style.setProperty('--mx', `${e.clientX - b.left}px`); lit.style.setProperty('--my', `${e.clientY - b.top}px`); }
      to.x = clamp((e.clientX / innerWidth) * 2 - 1); to.y = clamp((e.clientY / innerHeight) * 2 - 1);
      const el = e.target.closest?.('.tile, [data-tilt]') || null;
      if (over && over !== el) { const s = leaning.get(over); if (s) s.tx = s.ty = 0; }
      over = el;
      if (el) { const b = el.getBoundingClientRect(), s = leaning.get(el) || { x: 0, y: 0 }; s.tx = clamp(((e.clientX - b.left) / b.width) * 2 - 1); s.ty = clamp(((e.clientY - b.top) / b.height) * 2 - 1); leaning.set(el, s); }
      wake();
    }, { passive: true });
    document.documentElement.addEventListener('pointerleave', () => { to.x = to.y = 0; for (const s of leaning.values()) s.tx = s.ty = 0; wake(); });
  } else {
    // phones that report their tilt without asking (Android). iPhones would show a permission question, so they just don't get it.
    let rest = null;
    addEventListener('deviceorientation', (e) => {
      if (e.gamma == null) return;
      rest ??= { g: e.gamma, b: e.beta };
      rest.g += (e.gamma - rest.g) * 0.01; rest.b += (e.beta - rest.b) * 0.01; // however the phone is held becomes "straight"
      to.x = clamp((e.gamma - rest.g) / 22); to.y = clamp((e.beta - rest.b) / 22);
      wake();
    });
  }
  const scrolled = () => onScroll(Math.min(1.5, scrollY / innerHeight));
  addEventListener('scroll', scrolled, { passive: true });
  scrolled();
}
