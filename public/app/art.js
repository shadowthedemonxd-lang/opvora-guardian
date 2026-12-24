// Small drawn scenes, one per situation. Same world as the cards: a flat tint, engraved lines, paper slips, and the evening's three lights.
// Colours come from the scene they sit on (objects.css): --deep a darker tint, --slip paper, --glow peach, --cool sky, --bad coral, --good green.
const slip = (x, y, turn, extra = '') => `<g transform="translate(${x} ${y}) rotate(${turn})"><path d="M-25-31h50v58l-6.25 5-6.25-5-6.25 5-6.25-5-6.25 5-6.25-5-6.25 5-6.25-5z" fill="var(--slip)"/><path d="M-16-20h20M-16-11h32M-16-2h32" stroke="#2b3146" stroke-opacity=".35" stroke-width="3" stroke-linecap="round"/>${extra}</g>`;
const globe = '<circle cx="100" cy="196" r="118" fill="var(--deep)"/><g fill="none" stroke="var(--line)" stroke-opacity=".5"><ellipse cx="100" cy="196" rx="40" ry="118"/><ellipse cx="100" cy="196" rx="82" ry="118"/><path d="M-8 148Q100 118 208 148M-16 176Q100 146 216 176M100 78v60"/></g>';
const pin = (x, y, color) => `<path d="M${x} ${y}c-9-11-13-16-13-23a13 13 0 0 1 26 0c0 7-4 12-13 23z" fill="${color}"/><circle cx="${x}" cy="${y - 23}" r="4.6" fill="var(--deep)"/>`;
const coin = (x, y) => `<path d="M${x - 24} ${y}v9c0 5 11 9 24 9s24-4 24-9v-9z" fill="#c98d63"/><ellipse cx="${x}" cy="${y}" rx="24" ry="9" fill="var(--glow)"/><ellipse cx="${x}" cy="${y}" rx="15" ry="5" fill="none" stroke="#c98d63" stroke-width="2"/>`;

const ART = {
  // three in the morning
  charge: `<circle cx="146" cy="40" r="25" fill="var(--glow)"/><circle cx="135" cy="33" r="22" fill="var(--tint)"/><g fill="var(--cool)"><circle cx="42" cy="24" r="2"/><circle cx="82" cy="14" r="1.6"/><circle cx="104" cy="42" r="2"/><circle cx="184" cy="78" r="1.7"/><circle cx="22" cy="58" r="1.5"/></g>
    <path d="M0 106Q48 82 96 100T200 92V120H0z" fill="var(--deep)"/>${slip(72, 74, -9, '<circle cx="18" cy="24" r="15" fill="var(--bad)"/><path d="M18 16v9M18 31v.1" stroke="#2c0a08" stroke-width="4.4" stroke-linecap="round"/>')}`,
  // one after another
  burst: `${slip(30, 112, -28)}${slip(62, 96, -16)}${slip(96, 88, -4)}${slip(130, 92, 9)}${slip(162, 106, 21, '<circle cx="14" cy="-20" r="15" fill="var(--bad)"/><path d="M8-20h12M14-26v12" stroke="#2c0a08" stroke-width="4" stroke-linecap="round"/>')}`,
  far: `${globe}<path class="art__route" d="M44 93Q96-22 158 91" fill="none" stroke="var(--glow)" stroke-width="3.4" stroke-dasharray="2 9" stroke-linecap="round"/>${pin(44, 94, 'var(--cool)')}${pin(158, 92, 'var(--bad)')}`,
  friend: `${globe}<path d="M44 93Q100-22 158 91" fill="none" stroke="var(--line)" stroke-width="3.4" stroke-linecap="round"/>${pin(44, 94, 'var(--line)')}${pin(158, 92, 'var(--line)')}<circle cx="101" cy="35" r="19" fill="var(--good)"/><path d="M92 35l6.5 7 12-13" fill="none" stroke="#fff" stroke-width="4.6" stroke-linecap="round" stroke-linejoin="round"/>`,
  // a link with a hook in it
  link: `<g transform="translate(-28 -22) scale(1.24)"><path d="M118 0v52" stroke="var(--glow)" stroke-width="3"/><path d="M118 50v30c0 34-46 34-46 4 0-5 2-9 5-13l5 15" fill="none" stroke="var(--glow)" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><circle cx="118" cy="50" r="7" fill="none" stroke="var(--glow)" stroke-width="5"/>
    <g transform="rotate(-24 86 74)" fill="none" stroke="var(--slip)" stroke-width="10"><path d="M84 58H56a17 17 0 0 0 0 34h20"/><path d="M96 92h28a17 17 0 0 0 0-34h-20"/></g><path d="M118 78c0 34-46 36-46 6" fill="none" stroke="var(--glow)" stroke-width="7" stroke-linecap="round"/></g>`,
  password: `<rect x="34" y="20" width="132" height="86" rx="9" fill="var(--slip)"/><path d="M34 40V29a9 9 0 0 1 9-9h114a9 9 0 0 1 9 9v11z" fill="var(--deep)"/><g fill="var(--bad)"><circle cx="47" cy="30" r="3.6"/><circle cx="59" cy="30" r="3.6" fill="var(--glow)"/><circle cx="71" cy="30" r="3.6" fill="var(--cool)"/></g>
    <rect x="50" y="54" width="100" height="24" rx="6" fill="#fff" stroke="#2b3146" stroke-opacity=".4" stroke-width="2"/><g fill="#2b3146"><circle cx="64" cy="66" r="4"/><circle cx="78" cy="66" r="4"/><circle cx="92" cy="66" r="4"/><circle cx="106" cy="66" r="4"/></g><rect x="50" y="86" width="46" height="11" rx="5.5" fill="var(--bad)"/><path d="M128 74l28 24-12 2 7 14-8 4-7-14-8 9z" fill="var(--line)" stroke="var(--tint)" stroke-width="3" stroke-linejoin="round"/>`,
  code: `<path d="M34 18h132a12 12 0 0 1 12 12v46a12 12 0 0 1-12 12H72l-24 22V88H34a12 12 0 0 1-12-12V30a12 12 0 0 1 12-12z" fill="var(--slip)"/><g fill="#2b3146" font-family="Bricolage Grotesque, sans-serif" font-weight="800" font-size="34" text-anchor="middle"><text x="64" y="65">4</text><text x="87" y="65">8</text><text x="110" y="65">2</text></g><g fill="var(--bad)"><circle cx="134" cy="54" r="5"/><circle cx="150" cy="54" r="5"/></g>`,
  threat: `<path d="M22 26h92a11 11 0 0 1 11 11v32a11 11 0 0 1-11 11H60L38 99V80H22a11 11 0 0 1-11-11V37a11 11 0 0 1 11-11z" fill="var(--deep)"/><path d="M28 44h70M28 59h46" stroke="var(--line)" stroke-opacity=".7" stroke-width="5" stroke-linecap="round"/><path d="M140 28l9 17 19-5-5 19 17 9-17 9 5 19-19-5-9 17-9-17-19 5 5-19-17-9 17-9-5-19 19 5z" fill="var(--bad)"/><path d="M140 52v18M140 83v.1" stroke="#2c0a08" stroke-width="8" stroke-linecap="round"/>`,
  money: `${coin(58, 92)}${coin(58, 78)}${coin(58, 64)}<g transform="rotate(16 128 40)">${coin(128, 40)}</g><path d="M84 52Q98 34 104 38" fill="none" stroke="var(--line)" stroke-width="3" stroke-dasharray="2 8" stroke-linecap="round"/><path d="M158 34q14-2 22-14M176 32l5-13-13 3" fill="none" stroke="var(--line)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`,
  account: `<path d="M124 54V36a22 22 0 0 0-43-6" fill="none" stroke="var(--cool)" stroke-width="10" stroke-linecap="round"/><rect x="62" y="52" width="78" height="58" rx="11" fill="var(--glow)"/><circle cx="101" cy="75" r="8" fill="#2b3146"/><path d="M101 78v15" stroke="#2b3146" stroke-width="7" stroke-linecap="round"/><g stroke="var(--line)" stroke-width="4" stroke-linecap="round"><path d="M50 34l-11-7M46 50H33M154 40l10-8"/></g>`,
};

/** A decorative drawing; whatever it shows is also said in words next to it. */
export function art(name) {
  const box = document.createElement('span');
  box.className = 'art'; box.setAttribute('aria-hidden', 'true');
  box.innerHTML = `<svg viewBox="0 0 200 120">${ART[name] || ''}</svg>`;
  return box;
}
