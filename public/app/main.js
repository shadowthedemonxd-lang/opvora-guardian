// OPVORA app (beta). The 3D Guardian lives on every main screen: it watches (home), reads (check) and gives the verdict. Routes: #/home, #/accounts[/id], #/check, #/result, #/history[/id], #/assistant, #/help, #/settings.
import { GUIDES, RULES_ES } from './strings.js';
import { startHome, rise } from './home.js';
import { startDepth } from './depth.js';
import { startWallet, engrave, DESIGN_KEY } from './wallet.js';
import { art } from './art.js';
import { t, getLang, onLang } from '../i18n.js';
import { $, h, icon, sevLabel, analyze, streamChat, md, initPrefs, EXAMPLES, EX_LABEL } from '../shared.js';

initPrefs();

/* ---------- the 3D Guardian: an extra, never a requirement ---------- */
let guardian = null, home = null, wallet = null;
/** Fetched after the app is already usable, so a slow phone never waits for it. */
async function wakeGuardian() {
  try {
    const { createGuardian } = await import('./scene.js');
    await Promise.race([Promise.all(['800 40px "Bricolage Grotesque"', '700 40px "Atkinson Hyperlegible Next"'].map((f) => document.fonts.load(f))), new Promise((ok) => setTimeout(ok, 1500))]); // the 3D payment slips are drawn with these
    const g = createGuardian();
    await g.ready;
    guardian = g;
    route();
  } catch (err) { console.warn('3D off, using the flat logo:', err.message); }
}
/** One world behind every screen. app.css says where the Guardian stands on each; the camera glides there. */
const toWorld = () => { guardian?.attach($('#world')); guardian?.aim(); };
const viewEl = (v) => document.querySelector(`[data-view="${v}"]`);

/* ---------- this browser's storage ---------- */
const KEYS = { hist: 'opvora-history', keep: 'opvora-keep-history' };
const store = {
  get(key, fallback) { try { const v = localStorage.getItem(key); return v == null ? fallback : JSON.parse(v); } catch { return fallback; } },
  set(key, v) { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* storage full or blocked: the app keeps working in memory */ } },
};
const HIST_MAX = 50;
let hist = store.get(KEYS.hist, []);
if (!Array.isArray(hist)) hist = [];
hist = hist.filter((e) => e && e.id && e.r && typeof e.content === 'string');
const keepHistory = () => store.get(KEYS.keep, true) !== false;
let lastCheck = null; // also in memory when history is off, so the assistant can see it this session

const saveHist = () => store.set(KEYS.hist, hist);
function addCheck(kind, content, r, extra) {
  const entry = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), at: Date.now(), kind, content, r, lang: getLang(), ...extra };
  lastCheck = entry;
  if (keepHistory() && !entry.example) { hist.unshift(entry); hist.length = Math.min(hist.length, HIST_MAX); saveHist(); }
  return entry;
}

const locale = () => (getLang() === 'es' ? 'es-MX' : 'en');
function when(ts) {
  const d = new Date(ts), today = new Date().toDateString() === d.toDateString();
  return new Intl.DateTimeFormat(locale(), today ? { hour: 'numeric', minute: '2-digit' } : { day: 'numeric', month: 'long' }).format(d);
}

/** Two-step button for anything that deletes: first tap arms it for 4 s, second tap acts. */
function confirmButton(btn, labelKey, confirmKey, action) {
  let armed = false, timer;
  const paint = () => { btn.querySelector('span').textContent = t(armed ? confirmKey : labelKey); btn.classList.toggle('is-armed', armed); };
  btn.addEventListener('click', () => {
    if (!armed) { armed = true; paint(); timer = setTimeout(() => { armed = false; paint(); }, 4000); return; }
    clearTimeout(timer); armed = false; paint(); action();
  });
  onLang(paint);
  paint();
}

/* ---------- router ---------- */
const VIEWS = ['home', 'accounts', 'check', 'result', 'history', 'assistant', 'help', 'settings'];
let current = null, booted = false, shown = null; // shown: the entry on the verdict screen
function route() {
  const [name, arg] = location.hash.replace(/^#\/?/, '').split('/');
  let view = VIEWS.includes(name) ? name : 'home';
  if (view === 'result' && !shown) view = 'check';
  const key = `${view}/${arg || ''}`, changed = key !== current;
  current = key;
  hush();
  cancelCheck();
  document.querySelectorAll('[data-view]').forEach((s) => { s.hidden = s.dataset.view !== view; });
  const tab = { result: 'check', history: 'check', assistant: 'help' }[view] || view;
  document.querySelectorAll('[data-route]').forEach((a) => { if (a.dataset.route === tab) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  delete document.body.dataset.tone;
  if (view === 'result') renderVerdict($('#result'), shown);
  if (view === 'check') paintInput();
  if (view === 'history') showHistory(arg);
  if (view === 'settings') paintSettings();
  if (view === 'assistant') growInput();
  if (view === 'home') home?.shown(); else wallet?.close();
  if (view === 'accounts') wallet?.show(arg);
  if (view === 'check') { rise($('#check-title'), t('home.title')); guardian?.mood('calm'); }
  if (view !== 'home') guardian?.clear();
  document.body.dataset.at = view;
  if (['accounts', 'history', 'assistant', 'help', 'settings'].includes(view) && !arg) guardian?.mood('calm');
  toWorld();
  document.title = `${t(`app.title.${view}`)} · OPVORA`;
  if (changed && booted) {
    window.scrollTo(0, 0);
    [...document.querySelectorAll(`[data-view="${view}"] h1`)].find((x) => x.offsetParent)?.focus({ preventScroll: true }); // screen readers hear where they landed
  }
}
addEventListener('hashchange', route);
const go = (hash) => { if (location.hash === hash) route(); else location.hash = hash; };

/* ---------- check: paste, or write ---------- */
const form = $('#check-form'), input = $('#check-input'), btn = $('#check-btn'), notice = $('#notice');
const looksLikeLink = (s) => !/\s/.test(s) && (/^[a-z][a-z0-9+.-]*:\/\/\S/i.test(s) || /^[\w-]+(\.[\w-]+)+([/?#:]\S*)?$/.test(s));
/** One loose word that is not a link may be a password or a code: never send it without asking. */
const looksPrivate = (s) => !/\s/.test(s) && !looksLikeLink(s);

let noticeKey = null;
function tell(key) { noticeKey = key; notice.hidden = !key; notice.textContent = key ? t(key) : ''; }
function paintInput() {
  const text = input.value.trim();
  btn.hidden = !text;
  $('#check-readout').textContent = text ? `${t(looksLikeLink(text) ? 'scan.link' : 'scan.message')}, ${text.length}/4000` : '';
  input.style.height = '';
  if (input.value && input.offsetParent) input.style.height = `${Math.min(input.scrollHeight + 4, 260)}px`; // measuring a hidden box gives 0
}
function take(text) {
  text = text.trim();
  if (!text) return tell('home.nothing');
  const cut = text.length > input.maxLength;
  input.value = text.slice(0, input.maxLength);
  paintInput();
  if (looksPrivate(input.value)) return tell('home.private');
  runCheck(input.value, { cut });
}
$('#paste-btn').addEventListener('click', async () => {
  tell(null);
  let text;
  try { text = await navigator.clipboard.readText(); } catch { // the browser said no, or has no clipboard access
    if (input.value.trim()) return take(input.value);
    tell('home.blocked');
    return input.focus();
  }
  take(text);
});
input.addEventListener('paste', (e) => { // pasting by hand checks right away too
  const text = e.clipboardData?.getData('text');
  if (!text || input.value.trim()) return;
  e.preventDefault();
  tell(null);
  take(text);
});
input.addEventListener('input', () => { tell(null); paintInput(); });
input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); } });
form.addEventListener('submit', (e) => { e.preventDefault(); const text = input.value.trim(); if (text) runCheck(text); else input.focus(); });

function renderExamples() {
  const all = [...EXAMPLES.message, EXAMPLES.url[0]];
  $('#check-examples').replaceChildren(...all.map(([key, text]) => {
    const say = typeof text === 'string' ? text : text[getLang()];
    return h('button', { type: 'button', class: 'sms', onclick: () => runCheck(say, { example: true }) }, h('b', {}, EX_LABEL[getLang()][key]), h('span', {}, say));
  }));
}

/* ---------- is the AI answering? Hidden until a check has told us, so it never claims more than we know ---------- */
let aiUp = null;
function paintStatus(up = aiUp) {
  aiUp = up;
  const el = $('[data-ai-status]');
  el.hidden = aiUp === null;
  el.classList.toggle('is-down', aiUp === false);
  el.lastElementChild.textContent = aiUp === null ? '' : t(aiUp ? 'status.online' : 'status.fallback');
}

/* ---------- reading ---------- */
let turn = 0, sayTimer;
function setBusy(on) {
  $('#busy').hidden = !on;
  $('#home').hidden = $('#home-more').hidden = on;
  document.body.toggleAttribute('data-busy', on);
  guardian?.aim();
  clearInterval(sayTimer);
}
function cancelCheck() { turn++; setBusy(false); }
async function runCheck(content, { example = false, cut = false } = {}) {
  if (!navigator.onLine) return tell('app.offline');
  if (!/^#\/check$/.test(location.hash)) { history.replaceState(null, '', '#/check'); route(); }
  tell(null);
  setBusy(true);
  guardian?.mood('scan');
  const mine = ++turn, say = $('#busy-say');
  let i = 0;
  say.textContent = t('busy.0');
  sayTimer = setInterval(() => { i = Math.min(i + 1, 2); say.textContent = t(`busy.${i}`); }, 2600);
  $('#busy-quote').textContent = content;
  window.scrollTo(0, 0);
  try {
    const kind = looksLikeLink(content) ? 'url' : 'message';
    const r = await analyze(kind, content);
    paintStatus(r.source === 'ai');
    if (mine !== turn) return; // cancelled, or the person went elsewhere
    shown = addCheck(r.kind || kind, content, r, { example, cut });
    input.value = '';
    paintInput();
    go('#/result');
  } catch (err) {
    if (mine !== turn) return;
    cancelCheck();
    guardian?.mood('calm');
    input.value = content;
    paintInput();
    tell('home.failed');
    console.error(err);
  }
}
$('#busy-cancel').addEventListener('click', () => { cancelCheck(); guardian?.mood('calm'); $('#paste-btn').focus(); });

/* ---------- verdict ---------- */
const TONE_ICON = { danger: 'i-cross', careful: 'i-bang', fine: 'i-tick', safe: 'i-tick', unknown: 'i-query' };
function toneOf(r) {
  if (r.verdict === 'unverified') return 'unknown';
  if (r.severity === 'critical' || r.severity === 'high') return 'danger';
  if (r.severity === 'medium' || (r.severity === 'low' && r.source !== 'ai')) return 'careful';
  return r.severity === 'low' ? 'fine' : 'safe';
}
const isThreat = (r) => r.signals.some((s) => ['threat', 'extortion'].includes(s.id)) || /threat|coerc|extor|harass|stalk|blackmail|amenaza|coacci|acoso|chantaje/i.test(r.category);
/** The rule fallback comes back from the server in English and in technical words; say it plainly here. */
const plain = (r) => (r.source === 'ai'
  ? { summary: r.summary, steps: r.actions }
  : { summary: t(r.signals.length ? 'v.rulesHit' : 'v.rulesNone'), steps: [t('v.rules1'), t('v.rules2'), t('v.rules3')] });
/** With threats, keeping proof must come before blocking, so it never ends up hidden in the full analysis. */
function evidenceEarly(steps) {
  const i = steps.findIndex((s) => /evidenc|screenshot|captura/i.test(s));
  return i > 1 ? [steps[0], steps[i], ...steps.slice(1, i), ...steps.slice(i + 1)] : steps;
}
const ruleLabel = (s) => (getLang() === 'es' && RULES_ES[s.id]) || s.label;

/** The one verdict screen, used right after a check and for saved ones. */
function renderVerdict(root, entry, { saved = false } = {}) {
  const { r } = entry, tone = toneOf(r), { summary, steps: given } = plain(r), steps = isThreat(r) ? evidenceEarly(given) : given, top = steps.slice(0, 3);
  root.dataset.tone = tone;
  guardian?.mood(tone);
  const ask = t('app.askPrompt', { title: r.title, what: t(entry.kind === 'url' ? 'scan.link' : 'scan.message').toLowerCase(), sev: sevLabel(r.severity) });

  const listen = h('button', { class: 'btn btn--line', type: 'button' }, icon('i-sound'), h('span', {}, t('v.listen')));
  wireSpeech(listen, `${t(`v.${tone}`)} ${summary} ${t('v.now')}: ${top.map((s, i) => `${i + 1}. ${s}`).join(' ')}`, entry.lang);
  const share = h('button', { class: 'btn btn--line', type: 'button', onclick: () => shareVerdict(share, `${t('v.shareLead')} ${t(`v.${tone}`)}\n\n${r.source === 'ai' ? `${r.title}. ` : ''}${summary}\n\n${t('v.now')}:\n${top.map((s, i) => `${i + 1}. ${s}`).join('\n')}`) }, icon('i-share'), h('span', {}, t('v.share')));

  const h1 = h('h1', { tabindex: '-1' });
  rise(h1, t(`v.${tone}`));
  const full = h('div', { class: 'full', id: `full-${entry.id}`, hidden: '' });
  const fullBtn = h('button', { class: 'btn btn--line fullbtn', type: 'button', 'aria-expanded': 'false', 'aria-controls': full.id, onclick: () => {
    const open = full.hidden;
    if (open && !full.childElementCount) full.append(...fullAnalysis(entry, steps));
    full.hidden = !open;
    fullBtn.setAttribute('aria-expanded', String(open));
    fullBtn.firstChild.textContent = t(open ? 'v.hideFull' : 'v.full');
    if (open) full.scrollIntoView({ block: 'start', behavior: 'smooth' });
  } }, h('span', {}, t('v.full')), icon('i-down'));

  root.replaceChildren(
    h('div', { class: 'stage stage--result' },
      h('div', { class: 'stage__in' },
        saved && h('a', { class: 'back', href: '#/history' }, icon('i-back'), t('app.back')),
        h('p', { class: 'sealtag' }, h('span', { class: 'sealtag__dot' }, icon(TONE_ICON[tone])), h('span', {}, `${t('full.risk')}: ${sevLabel(r.severity).toLowerCase()}, ${r.risk_score}/100`), entry.example && h('span', { class: 'sealtag__ex' }, t('v.example'))),
        h1,
        h('p', { class: 'lead' }, summary))),
    h('div', { class: 'after' },
      h('div', { class: 'paper' }, h('h2', {}, t(tone === 'safe' ? 'v.nowSafe' : 'v.now')), h('ol', { class: 'steps' }, top.map((s) => h('li', {}, s)))),
      h('div', { class: 'after__side' },
        h('a', { class: 'go', href: '#/check' }, t('v.another')),
        listen, share,
        h('button', { class: 'btn btn--line', type: 'button', onclick: () => askAbout(ask) }, icon('i-msg'), h('span', {}, t('v.ask')))),
      tone === 'danger' && isThreat(r) && h('div', { class: 'call' }, h('p', {}, t('v.call')), h('a', { href: 'tel:911' }, icon('i-phone'), '911'), h('a', { href: 'tel:088' }, icon('i-phone'), '088')),
      h('div', { class: 'after__wide' },
        fullBtn, full,
        saved && h('button', { class: 'btn btn--quiet', type: 'button', style: 'justify-self:start', onclick: () => { hist = hist.filter((e) => e !== entry); saveHist(); go('#/history'); } }, icon('i-trash'), t('app.hist.delete')))));
}

/** The chart and the evidence, for whoever wants it. */
function fullAnalysis({ r, content, kind, cut, at }, steps) {
  const ai = r.source === 'ai', sevs = ['none', 'low', 'medium', 'high', 'critical'];
  return [
    h('div', { class: 'full__wide' },
      h('div', { class: 'full__head' }, h('h3', {}, t('full.risk')), h('b', {}, String(r.risk_score), h('small', {}, '/100'))),
      h('div', { class: 'scale' },
        h('span', { class: 'scale__pin', style: `left:${r.risk_score}%` }),
        h('div', { class: 'scale__bar', 'aria-hidden': 'true' }, sevs.map((s) => h('i', { 'data-sev': s }))),
        h('div', { class: 'scale__names' }, h('span', {}, sevLabel('none')), h('span', {}, sevLabel('medium')), h('span', {}, sevLabel('critical'))))),
    h('div', {}, h('h3', {}, t('full.rules')),
      r.signals.length
        ? h('div', { class: 'bars' }, [...r.signals].sort((a, b) => b.weight - a.weight).map((s) => h('div', { class: 'barrow' }, h('span', {}, ruleLabel(s)), h('b', {}, `+${s.weight}`), h('i', { style: `width:${Math.min(100, (s.weight / 35) * 100)}%` }))))
        : h('p', {}, t('full.noRules'))),
    ai && h('div', {}, h('h3', {}, t('full.ai')), h('ul', {}, r.indicators.map((x) => h('li', {}, x)))),
    ai && r.explanation && h('div', { class: 'full__wide' }, h('h3', {}, r.title), h('p', {}, r.explanation)),
    steps.length > 3 && h('div', { class: 'full__wide' }, h('h3', {}, t('full.more')), h('ul', {}, steps.slice(3).map((x) => h('li', {}, x)))),
    h('div', { class: 'full__wide' }, h('h3', {}, t('full.checked')), h('p', { class: 'full__quote' }, content), cut && h('p', { class: 'full__meta' }, t('full.cut'))),
    h('p', { class: 'full__wide full__meta' }, [ai ? `${r.category}. ${r.model}, ${(r.ms / 1000).toFixed(1)} s` : t('full.rulesOnly'), t(kind === 'url' ? 'scan.link' : 'scan.message'), t('full.ruleScore', { n: r.rule_score }), when(at)].join(' · ')),
  ].filter(Boolean);
}

/* Reading aloud uses only voices installed on the device, so nothing is sent to anyone. */
const synth = window.speechSynthesis;
const voiceFor = (lang) => {
  const all = (synth?.getVoices() || []).filter((v) => v.localService && v.lang.toLowerCase().startsWith(lang));
  return all.find((v) => /[-_](mx|us)$/i.test(v.lang)) || all[0];
};
let speaking = null;
function hush() { if (synth && speaking) { synth.cancel(); speaking.done(); } }
function wireSpeech(button, text, lang = getLang()) {
  const label = button.querySelector('span');
  const paint = () => { button.hidden = !voiceFor(lang); };
  paint();
  if (synth && button.hidden) synth.addEventListener('voiceschanged', paint, { once: true });
  button.addEventListener('click', () => {
    if (speaking) return hush();
    const u = new SpeechSynthesisUtterance(text);
    u.voice = voiceFor(lang);
    u.lang = u.voice.lang;
    u.rate = 0.9;
    const me = { u, done() { if (speaking === me) speaking = null; label.textContent = t('v.listen'); } };
    u.onend = u.onerror = me.done;
    speaking = me;
    label.textContent = t('v.stop');
    synth.speak(u);
  });
}

async function shareVerdict(button, text) {
  const label = button.querySelector('span');
  const flash = (key) => { label.textContent = t(key); setTimeout(() => { label.textContent = t('v.share'); }, 3500); };
  if (navigator.share) {
    try { await navigator.share({ text }); return; } catch (err) { if (err.name === 'AbortError') return; }
  }
  try { await navigator.clipboard.writeText(text); flash('v.copied'); } catch { flash('v.noShare'); }
}

/* ---------- history ---------- */
const histDetail = $('#hist-detail'), histPage = $('#hist-page'), histEmpty = $('#hist-empty'), histClear = $('#hist-clear');
function showHistory(id) {
  const entry = id && hist.find((e) => e.id === id);
  histDetail.hidden = !entry;
  histPage.hidden = Boolean(entry);
  if (entry) return renderVerdict(histDetail, entry, { saved: true });
  histClear.hidden = !hist.length;
  histEmpty.hidden = hist.length > 0;
  $('#hist-paper').hidden = !hist.length;
  if (!hist.length) {
    const on = keepHistory();
    histEmpty.replaceChildren(h('p', {}, t(on ? 'app.hist.empty' : 'app.hist.off')), h('a', { class: 'btn btn--lichen btn--big', href: on ? '#/check' : '#/settings' }, t(on ? 'app.hist.go' : 'app.hist.openSettings')));
    return;
  }
  $('#hist-list').replaceChildren(...hist.map((e) => {
    const tone = toneOf(e.r);
    return h('li', {}, h('a', { class: 'hrow', href: `#/history/${e.id}`, 'data-tone': tone },
      h('span', { class: 'hrow__dot' }, icon(TONE_ICON[tone])),
      h('span', { class: 'hrow__main' }, h('b', {}, t(`v.${tone}`)), h('span', {}, `${when(e.at)}. ${e.content}`)),
      icon('i-chevron')));
  }));
}
function clearHistory() { hist = []; saveHist(); route(); }
confirmButton(histClear, 'app.hist.clear', 'app.hist.confirm', clearHistory);

/* ---------- ask ---------- */
const log = $('#asst-log'), aForm = $('#asst-form'), aInput = $('#asst-input'), aSend = $('#asst-send'), suggest = $('#asst-suggest');
const convo = [];
let busy = false;

function growInput() { aInput.style.height = 'auto'; aInput.style.height = `${aInput.scrollHeight + 4}px`; }
const aiRow = (bubble) => h('div', { class: 'row row--ai' }, h('span', { class: 'chat__avatar', 'aria-hidden': 'true' }, icon('i-logo')), bubble);
function resetChat() {
  if (busy) return;
  convo.length = 0;
  log.replaceChildren(aiRow(h('div', { class: 'msg msg--ai' }, t('app.asst.greeting'))));
  suggest.hidden = false;
}
// What the assistant may see: this browser's own checks, labelled as real. Never the console demo.
// The server keeps only the first 2500 characters, so language and the latest check text go first.
function context() {
  const recent = keepHistory() ? hist.slice(0, 6) : lastCheck ? [lastCheck] : [];
  const lines = ['The user may be an older or non-technical person who is worried: use very short sentences, everyday words and at most 4 steps.'];
  if (getLang() === 'es') lines.push('The user is reading the app in Spanish; answer in Mexican Spanish unless they write in another language.');
  if (lastCheck) lines.push(`Text of the most recent check: ${lastCheck.content.slice(0, 600)}`);
  lines.push(recent.length
    ? "The user's own recent checks in this browser (real results, newest first):\n" + recent.map((e) => `- ${e.kind === 'url' ? 'Link' : 'Message'} rated ${e.r.severity} (${e.r.risk_score}/100): "${e.r.title}". ${e.r.summary}`).join('\n')
    : 'The user has not checked anything in this browser yet.');
  return lines.join('\n');
}
async function send(text) {
  text = text.trim();
  if (!text || busy) return;
  busy = true;
  aSend.disabled = true;
  log.setAttribute('aria-busy', 'true');
  aInput.value = '';
  growInput();
  suggest.hidden = true;
  log.append(h('div', { class: 'row row--user' }, h('div', { class: 'msg msg--user' }, text)));
  convo.push({ role: 'user', content: text });
  const bubble = h('div', { class: 'msg msg--ai' }, h('span', { class: 'typing', 'aria-label': t('chat.typing') }, h('i'), h('i'), h('i')));
  log.append(aiRow(bubble));
  log.scrollTop = log.scrollHeight;
  try {
    const answer = await streamChat(convo, context(), (so) => { bubble.innerHTML = md(so); bubble.classList.add('cursor'); log.scrollTop = log.scrollHeight; });
    convo.push({ role: 'assistant', content: answer });
  } catch (err) {
    convo.pop();
    bubble.classList.add('msg--err');
    bubble.textContent = err.message;
  } finally {
    bubble.classList.remove('cursor');
    log.removeAttribute('aria-busy');
    busy = false;
    aSend.disabled = false;
  }
}
function askAbout(prompt) { go('#/assistant'); send(prompt); }
aForm.addEventListener('submit', (e) => { e.preventDefault(); send(aInput.value); });
aInput.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(aInput.value); } });
aInput.addEventListener('input', growInput);
suggest.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) send(b.textContent); });
$('#asst-clear').addEventListener('click', () => { resetChat(); aInput.focus(); });

/* ---------- it already happened ---------- */
const GUIDE_ART = [['link', 'nu'], ['password', 'main'], ['code', 'hsbc'], ['threat', 'santander'], ['money', 'banorte'], ['account', 'azteca']]; // in the order of GUIDES
function renderGuides() {
  $('#guides').replaceChildren(...GUIDES[getLang()].map((g, i) => h('details', { class: `guide scene--${GUIDE_ART[i][0]}`, name: 'guide' },
    h('summary', { style: `--lines:${engrave(GUIDE_ART[i][1], GUIDE_ART[i][0] === 'code' ? '#4b3a22' : '#fff')}` }, h('span', {}, g.title, h('small', {}, g.when)), art(GUIDE_ART[i][0])),
    h('div', { class: 'guide__body paper' },
      h('ol', { class: 'steps' }, g.steps.map((s) => h('li', {}, s))),
      h('button', { class: 'btn btn--line', type: 'button', onclick: () => askAbout(g.ask) }, icon('i-msg'), t('app.help.ask'))))));
}

/* ---------- settings ---------- */
const keepBox = $('#keep-hist');
function paintSettings() {
  keepBox.checked = keepHistory();
  $('#hist-size').textContent = t(hist.length === 1 ? 'app.set.histOne' : hist.length ? 'app.set.histSize' : 'app.set.histNone', { n: hist.length });
  $('#set-clear').disabled = !hist.length;
}
const paintNote = () => { $('#check-note').textContent = t(keepHistory() ? 'home.noteOn' : 'home.noteOff'); };
keepBox.addEventListener('change', () => { store.set(KEYS.keep, keepBox.checked); paintNote(); paintSettings(); });
confirmButton($('#set-clear'), 'app.set.clearBtn', 'app.set.confirm', clearHistory);
confirmButton($('#set-reset'), 'app.set.resetBtn', 'app.set.confirm', () => {
  for (const k of [...Object.values(KEYS), 'opvora-welcomed', 'opvora-theme', 'opvora-lang', 'opvora-text', 'opvora-auto', DESIGN_KEY]) try { localStorage.removeItem(k); } catch { /* storage blocked */ }
  location.replace('/app/#/home');
  location.reload();
});

const root = document.documentElement;
function paintSize() { document.querySelectorAll('[data-size-set]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.sizeSet === (root.dataset.size || 'm')))); }
document.querySelectorAll('[data-size-set]').forEach((b) => b.addEventListener('click', () => {
  const size = b.dataset.sizeSet;
  if (size === 'm') delete root.dataset.size; else root.dataset.size = size;
  try { localStorage.setItem('opvora-text', size); } catch { /* storage blocked */ }
  paintSize();
  paintInput();
}));

/* ---------- language, start ---------- */
wallet = startWallet({ go, onDeal: toWorld });
startDepth({ card: wallet.mainCard, onScroll: (v) => guardian?.scroll(v) });
home = startHome({ guardian: () => guardian, isHome: () => !viewEl('home').hidden && !$('#alert').open, attachHome: toWorld });
onLang(() => { renderExamples(); paintNote(); paintStatus(); tell(noticeKey); if (!convo.length) resetChat(); renderGuides(); route(); });
renderExamples();
paintNote();
paintStatus();
paintSize();
resetChat();
renderGuides();
route();
booted = true;

// text typed into the home page's box arrives here once and is checked right away
let handoff = null;
try { handoff = sessionStorage.getItem('opvora-handoff'); sessionStorage.removeItem('opvora-handoff'); } catch { /* storage blocked */ }
if (handoff) take(handoff);
requestAnimationFrame(() => setTimeout(wakeGuardian, 60)); // after the first picture is on screen
