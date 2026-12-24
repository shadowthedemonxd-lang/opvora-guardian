// The Guardian in 3D: OPVORA's shield, broken ring and core, built as a real object that does the work on screen.
// Movements fly in as small cards, pass in front of the ring to be checked, and drop into the activity list below.
// One canvas for the whole app. CSS places the shield with --gx, --gy (centre) and --gs (height).
// Drawn straight to the screen at full sharpness: no post-processing passes, the glow is painted into two textures instead.
// That is what keeps it crisp and light enough for phones.
import * as T from '/vendor/three.js';

const still = matchMedia('(prefers-reduced-motion: reduce)');
const TAU = Math.PI * 2;
/** c colour, spin ring speed, gap opening left in the ring (0 = shut), spread distance between the shells, wave floor height, beat core pulse */
const MOODS = {
  calm: { c: '#9fcdf7', spin: 0.35, gap: 0.24, spread: 1, wave: 0.16, beat: 0.9 },
  relaxed: { c: '#b8b4f3', spin: 0.2, gap: 0.34, spread: 1.15, wave: 0.12, beat: 0.6 },
  scan: { c: '#b9defc', spin: 6.5, gap: 0.42, spread: 1.7, wave: 0.42, beat: 4.5 },
  danger: { c: '#ff5f52', spin: 0, gap: 0, spread: 0.12, wave: 0.55, beat: 5.5 },
  careful: { c: '#ffa94f', spin: 0.7, gap: 0.12, spread: 0.6, wave: 0.3, beat: 2.4 },
  fine: { c: '#86abff', spin: 0.4, gap: 0.2, spread: 0.9, wave: 0.18, beat: 1 },
  safe: { c: '#68d99d', spin: 0.3, gap: 0, spread: 0.8, wave: 0.16, beat: 0.8 },
  unknown: { c: '#c2ccd6', spin: 0.5, gap: 0.5, spread: 1.3, wave: 0.14, beat: 0.6 },
};

/** Soft studio light, cool on one side and rosy on the other, so metal and glass have something to reflect. */
export function studio(renderer) {
  const s = new T.Scene(), pm = new T.PMREMGenerator(renderer);
  s.add(new T.Mesh(new T.SphereGeometry(20, 24, 16), new T.MeshBasicMaterial({ color: '#36455f', side: T.BackSide })));
  const panel = (color, power, w, hgt, x, y, z) => {
    const m = new T.Mesh(new T.PlaneGeometry(w, hgt), new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(power), side: T.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
  };
  panel('#f6f3ee', 9, 9, 3, 0, 9, 4);
  panel('#f0cdc4', 2.6, 2.4, 9, -10, 1, 3);
  panel('#bcd6ee', 3, 2, 10, 10, 2, 1);
  panel('#ffffff', 5, 1.2, 7, 6, -1, 9);
  panel('#ffffff', 2.6, 8, 1, -2, -8, 6);
  const tex = pm.fromScene(s, 0.03).texture;
  pm.dispose();
  return tex;
}

/** The logo's shield outline, k = scale. */
export function shieldShape(k = 1) {
  const x = (v) => (v - 24) * 0.1 * k, y = (v) => (23.75 - v) * 0.1 * k, s = new T.Shape();
  s.moveTo(x(24), y(5.5)); s.lineTo(x(39.5), y(11)); s.lineTo(x(39.5), y(22.6));
  s.bezierCurveTo(x(39.5), y(32), x(33.1), y(38.6), x(24), y(42));
  s.bezierCurveTo(x(14.9), y(38.6), x(8.5), y(32), x(8.5), y(22.6));
  s.lineTo(x(8.5), y(11)); s.closePath();
  return s;
}
const shell = (outer, inner, depth, bevel) => {
  const s = shieldShape(outer); s.holes.push(new T.Path(shieldShape(inner).getPoints(40)));
  const g = new T.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 6, curveSegments: 40 });
  g.translate(0, 0, -depth / 2);
  return g;
};

/** A ring that can be drawn partly, so it can snap shut. */
class Ring extends T.Curve {
  constructor(r) { super(); this.r = r; }
  getPoint(t, out = new T.Vector3()) { return out.set(Math.cos(t * TAU) * this.r, Math.sin(t * TAU) * this.r, 0); }
}
const SEG = 160, RAD = 18;

function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.22, 'rgba(255,255,255,.42)'); g.addColorStop(0.55, 'rgba(255,255,255,.09)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  return new T.CanvasTexture(c);
}

/** Light spilling from a glowing line, painted once: many soft strokes on top of each other. 1 unit of the scene = 102.4 px. */
function bleed(draw) {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const x = c.getContext('2d'); x.translate(256, 256); x.scale(102.4, -102.4); x.lineJoin = 'round'; x.strokeStyle = '#fff';
  for (let i = 0; i < 26; i++) { x.globalAlpha = 0.012 + i * 0.0012; x.lineWidth = 1.15 * (1 - i / 26) ** 1.5 + 0.03; x.beginPath(); draw(x); x.stroke(); }
  return new T.CanvasTexture(c);
}

/** The evening sky behind everything: slate blue, one warm line of rose at the horizon. A little grain keeps the fade from showing steps. */
function dusk() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 512;
  const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 512);
  [[0, '#232f48'], [0.34, '#2c3a58'], [0.54, '#5a5674'], [0.64, '#95707f'], [0.69, '#b5877f'], [0.74, '#7c6379'], [0.86, '#34405e'], [1, '#232f48']].forEach(([at, color]) => g.addColorStop(at, color));
  x.fillStyle = g; x.fillRect(0, 0, 128, 512);
  const px = x.getImageData(0, 0, 128, 512);
  for (let i = 0; i < px.data.length; i += 4) { const n = (Math.random() - 0.5) * 3; for (let j = 0; j < 3; j++) px.data[i + j] += n; }
  x.putImageData(px, 0, 0);
  const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

/** A circle of points around the Guardian. It rests as a thin ring; `open` pops the points out into a globe, the ones nearest the finger first. */
const GLOBE = 2.5;
function pointCircle(tone, n) {
  const lanes = 3, all = [];
  for (let i = 0; i < n; i++) { const z = 1 - (2 * i + 1) / n, r = Math.sqrt(1 - z * z), a = i * 2.399963; all.push([Math.cos(a) * r, Math.sin(a) * r, z]); } // evenly spread over a globe
  all.sort((a, b) => Math.atan2(a[1], a[0]) - Math.atan2(b[1], b[0])); // each point goes to the nearest place on the ring, so none has to cross the shield
  const rest = [], ball = [], seed = [];
  all.forEach((p, i) => { const a = (i / n) * TAU - Math.PI, r = 2.34 + (i % lanes) * 0.11; rest.push(Math.cos(a) * r, Math.sin(a) * r, -0.6); ball.push(...p); seed.push(Math.random()); });
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(rest, 3)); g.setAttribute('ball', new T.Float32BufferAttribute(ball, 3)); g.setAttribute('seed', new T.Float32BufferAttribute(seed, 1));
  const uni = { open: { value: 0 }, stir: { value: 0 }, t: { value: 0 }, phase: { value: 0 }, glow: { value: 0 }, px: { value: 1 }, turn: { value: new T.Matrix3() }, from: { value: new T.Vector2(1, 0) }, finger: { value: new T.Vector3() }, c: { value: tone } };
  const mesh = new T.Points(g, new T.ShaderMaterial({ uniforms: uni, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: `attribute vec3 ball; attribute float seed; uniform float open,stir,t,phase,glow,px; uniform mat3 turn; uniform vec2 from; uniform vec3 finger; varying float a,w;
      void main(){
        vec2 dir=normalize(position.xy); float wait=acos(clamp(dot(dir,from),-1.,1.))/3.1416*.75+seed*.25;
        float o=clamp(open*1.7-wait*.7,0.,1.)-1.; float e=1.+2.5*o*o*o+1.5*o*o; // springs a little past its place, then settles
        vec3 s=turn*ball; s*=${GLOBE.toFixed(2)}*(1.+stir*.16*max(0.,sin(seed*40.+t*6.)));
        vec3 p=mix(position,s,e);
        float near=exp(-dot(p.xy-finger.xy,p.xy-finger.xy)*1.6)*finger.z; p*=1.+near*.16;
        float pulse=pow(max(0.,sin(atan(dir.y,dir.x)*2.-phase)),6.);
        float edge=smoothstep(.45,1.,length(p.xy)/${GLOBE.toFixed(2)}); // quiet over the shield, bright around it
        float shown=mix(1.,mix(.16,1.,edge)*(p.z<0.?.6:1.),clamp(e,0.,1.));
        w=clamp(pulse*.8+near+glow,0.,1.); a=shown*(.5+.5*w+.2*clamp(e,0.,1.));
        vec4 m=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m;
        gl_PointSize=max(1.5,px*(.045+.03*clamp(e,0.,1.)*(.6+seed*.8)+.035*near+.02*pulse)*projectionMatrix[1][1]/-m.z);
      }`,
    fragmentShader: `uniform vec3 c; varying float a,w; void main(){ float r=length(gl_PointCoord-.5); if(r>.5) discard; gl_FragColor=vec4(mix(mix(vec3(.55,.64,.78),c,.45),mix(c,vec3(1.),.08),w),a*smoothstep(.5,.32,r));\n#include <colorspace_fragment>\n}` }));
  mesh.frustumCulled = false; // the shader moves them
  return { mesh, uni };
}

export function createGuardian() {
  const canvas = document.createElement('canvas');
  canvas.className = 'gl'; canvas.setAttribute('aria-hidden', 'true');
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); // throws without WebGL; the caller keeps the flat logo
  renderer.toneMapping = T.NeutralToneMapping;
  renderer.toneMappingExposure = 1.2;
  const small = matchMedia('(max-width: 900px)').matches;
  const Metal = small ? T.MeshStandardMaterial : T.MeshPhysicalMaterial, coat = (o) => (small ? {} : o); // phones skip the second, clear layer of varnish
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(30, 1, 0.1, 80);
  scene.background = dusk();
  scene.fog = new T.Fog('#3a4664', 11, 27);
  scene.environment = studio(renderer);

  const tone = new T.Color(MOODS.calm.c), glowTex = glowTexture();
  const lit = (power) => { const m = new T.MeshStandardMaterial({ color: '#33506b', roughness: 0.3, emissive: tone, emissiveIntensity: power }); m.emissive = tone; m.userData.power = power; return m; };
  const metal = new Metal({ color: '#a7b7cd', metalness: 1, roughness: 0.24, ...coat({ clearcoat: 1, clearcoatRoughness: 0.18 }) });
  const darkMetal = new Metal({ color: '#6f82a0', metalness: 1, roughness: 0.34, ...coat({ clearcoat: 0.6 }) });

  /* ---------- the object ---------- */
  const root = new T.Group(); scene.add(root);
  const body = new T.Group(); root.add(body);
  const frame = new T.Mesh(shell(1, 0.84, 0.34, 0.07), metal);
  const glass = new T.Mesh(new T.ExtrudeGeometry(shieldShape(0.85), { depth: 0.05, bevelEnabled: false, curveSegments: 40 }), new Metal({
    color: '#46669a', metalness: 0.15, roughness: 0.08, ...coat({ clearcoat: 1, clearcoatRoughness: 0.04 }), transparent: true, opacity: 0.62 }));
  glass.position.z = -0.08;
  const seamMat = lit(2.4), seam = new T.Mesh(shell(0.845, 0.822, 0.05, 0), seamMat);
  seam.position.z = 0.17;
  body.add(frame, glass, seam);
  const spill = (tex, z, on) => { const m = new T.Mesh(new T.PlaneGeometry(5, 5), new T.MeshBasicMaterial({ map: tex, color: tone, blending: T.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false })); m.material.color = tone; m.position.z = z; on.add(m); return m.material; };
  const seamGlow = spill(bleed((x) => { shieldShape(0.833).getPoints(40).forEach((p, i) => (i ? x.lineTo(p.x, p.y) : x.moveTo(p.x, p.y))); }), 0.27, body); // just in front of the metal (its face is at 0.24): at the same depth the two flicker in squares
  const shells = [1.17, 1.36].map((k, i) => {
    const g = new T.Group(), rimMat = lit(0.5 - i * 0.22);
    const rim = new T.Mesh(shell(k * 0.985, k * 0.972, 0.05, 0), rimMat); rim.position.z = 0.09;
    g.add(new T.Mesh(shell(k, k * 0.945, 0.09, 0.025), darkMetal), rim);
    body.add(g);
    return g;
  });

  const eye = new T.Group(); eye.position.set(0, 0.125, 0.34); body.add(eye);
  const ringGeo = new T.TubeGeometry(new Ring(0.74), SEG, 0.13, RAD, true), ringMat = lit(1.9);
  const ring = new T.Mesh(ringGeo, ringMat), capGeo = new T.SphereGeometry(0.13, 20, 14);
  const capA = new T.Mesh(capGeo, ringMat), capB = new T.Mesh(capGeo, ringMat), spinner = new T.Group();
  spinner.add(ring, capA, capB);
  const coreMat = lit(2.6), core = new T.Mesh(new T.SphereGeometry(0.27, 40, 28), coreMat);
  const socket = new T.Mesh(new T.TorusGeometry(0.44, 0.05, 14, 60), metal);
  const glow = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: tone, blending: T.AdditiveBlending, transparent: true, opacity: 0.5, depthWrite: false }));
  glow.material.color = tone; glow.scale.setScalar(4.6); glow.position.z = -0.5;
  eye.add(spinner, core, socket, glow);
  const ringGlow = spill(bleed((x) => x.arc(0, 0, 0.74, 0, TAU)), -0.1, eye);

  /* one tilted orbit with a bright bead, and the circle of points */
  const orbits = [[2.3, 0.016, 1.12, 0.25]].map(([r, w, rx, ry]) => {
    const g = new T.Group(), spin = new T.Group();
    spin.add(new T.Mesh(new T.TorusGeometry(r, w, 8, 200), new T.MeshStandardMaterial({ color: '#a9b9c9', metalness: 1, roughness: 0.3 })));
    const bead = new T.Mesh(new T.SphereGeometry(0.075, 18, 12), lit(1.6)); bead.position.x = r;
    const halo = new T.Sprite(glow.material.clone()); halo.material.color = tone; halo.material.opacity = 0.32; halo.scale.setScalar(0.8); halo.position.x = r;
    spin.add(bead, halo); g.add(spin); g.rotation.set(rx, ry, 0); g.userData = { spin, v: 0.6 };
    root.add(g);
    return g;
  });
  const points = pointCircle(tone, small ? 330 : 540); root.add(points.mesh);

  /* the old dotted paper, as a living floor */
  let floor, dust;
  const uni = { t: { value: 0 }, amp: { value: 0.16 }, hit: { value: 9 }, c: { value: tone }, px: { value: 1 } };
  { const pts = []; for (let x = -15; x <= 15; x += small ? 0.46 : 0.34) for (let z = -13; z <= 7; z += small ? 0.46 : 0.34) pts.push(x, 0, z);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
    floor = new T.Points(g, new T.ShaderMaterial({ uniforms: uni, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      vertexShader: `uniform float t,amp,hit,px; varying float v,w; void main(){ vec3 p=position; float d=length(p.xz); float s=sin(d*1.25-t*1.7)*amp+sin(p.x*.6+t*.7)*amp*.6; float k=exp(-pow((d-hit*7.)*.9,2.)); p.y+=s+k*.55; v=smoothstep(15.,2.,d); w=clamp(s*1.6+.35,0.,1.)*.55+k; vec4 m=modelViewMatrix*vec4(p,1.); gl_PointSize=px*(20.+k*22.)/-m.z; gl_Position=projectionMatrix*m; }`,
      fragmentShader: `uniform vec3 c; varying float v,w; void main(){ float r=length(gl_PointCoord-.5); if(r>.5) discard; gl_FragColor=vec4(mix(vec3(.36,.44,.55),c,clamp(w,0.,1.)),v*(.25+w*.75)*smoothstep(.5,.3,r));\n#include <colorspace_fragment>\n}` }));
    floor.position.y = -2.75; scene.add(floor); }
  { const n = small ? 90 : 170, pts = new Float32Array(n * 3); for (let i = 0; i < n; i++) { pts[i * 3] = (Math.random() - 0.5) * 20; pts[i * 3 + 1] = Math.random() * 9 - 3; pts[i * 3 + 2] = Math.random() * -9 + 3; }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pts, 3));
    dust = new T.Points(g, new T.PointsMaterial({ size: 0.05, map: glowTex, color: '#f3dcd4', transparent: true, opacity: 0.6, depthWrite: false, blending: T.AdditiveBlending }));
    scene.add(dust); }

  const key = new T.DirectionalLight('#f8f3ec', 1.6); key.position.set(-3, 6, 6);
  const rim = new T.PointLight(tone, 26, 14); rim.color = tone; rim.position.set(0, 0.3, 2.6);
  scene.add(key, rim);

  /* ---------- movement cards ---------- */
  const path = new T.CatmullRomCurve3([[6.5, 3.2, -8], [4.1, 2.2, -2.6], [2, 0.7, 1.7], [0, 0.12, 2.3], [-0.35, -1.1, 2.7], [-0.2, -3.2, 2.9], [0.1, -6, 2]].map((p) => new T.Vector3(...p)));
  const cardGeo = new T.RoundedBoxGeometry(1.5, 0.86, 0.09, 5, 0.09), faceGeo = new T.PlaneGeometry(1.42, 0.78);
  const cards = [];
  function face(ctx, { title, value }, state) {
    const C = { new: ['#f3f1ec', '#232f48'], ok: ['#cdf0de', '#123f2b'], bad: ['#ff7a6e', '#2c0a08'] }[state];
    ctx.fillStyle = C[0]; ctx.fillRect(0, 0, 512, 282);
    ctx.fillStyle = C[1]; ctx.font = '700 44px "Atkinson Hyperlegible Next", sans-serif'; ctx.fillText(title, 34, 84, 370);
    ctx.font = '800 92px "Bricolage Grotesque", sans-serif'; ctx.fillText(value, 32, 214, 440);
    ctx.lineWidth = 12; ctx.lineCap = ctx.lineJoin = 'round'; ctx.strokeStyle = C[1]; ctx.beginPath();
    if (state === 'ok') { ctx.moveTo(424, 66); ctx.lineTo(442, 86); ctx.lineTo(476, 44); } else if (state === 'bad') { ctx.moveTo(430, 44); ctx.lineTo(472, 86); ctx.moveTo(472, 44); ctx.lineTo(430, 86); } else ctx.arc(452, 64, 18, 0.6, 5.4);
    ctx.stroke();
  }
  function card(label) {
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 282;
    const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4;
    const g = new T.Group(), f = new T.Mesh(faceGeo, new T.MeshBasicMaterial({ map: tex, toneMapped: true, color: '#e6e6e6' }));
    f.position.z = 0.047;
    g.add(new T.Mesh(cardGeo, new T.MeshPhysicalMaterial({ color: '#dfe6ee', roughness: 0.3, metalness: 0.1, clearcoat: 1 })), f);
    const me = { g, label, t: 0, state: 'new', wait: null, paint(state) { me.state = state; face(cv.getContext('2d'), label, state); tex.needsUpdate = true; }, drop() { scene.remove(g); cards.splice(cards.indexOf(me), 1); tex.dispose(); f.material.dispose(); me.wait?.(); me.wait = null; } }; // whoever waits is never left hanging
    me.paint('new'); scene.add(g); cards.push(me);
    return me;
  }

  /* ---------- mood, camera ---------- */
  let mood = MOODS.calm, now = { ...mood }, target = new T.Color(mood.c), drift = 0, drifted = 0, level = 0, place = null, want = { x: 0.5, y: 0.5, s: 0.6 }, size = [1, 1];
  let host = null, onScreen = true, shake = 0, flash = 0, held = null, lock = 0;
  const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  addEventListener('pointermove', (e) => { pointer.x = (e.clientX / innerWidth) * 2 - 1; pointer.y = (e.clientY / innerHeight) * 2 - 1; }, { passive: true });

  /* Dragging the Guardian: the globe of points opens under the finger, turns with it, keeps the throw and closes again. Vertical swipes still scroll the page (see touch-action in app.css). */
  const turn = new T.Quaternion(), dq = new T.Quaternion(), axis = new T.Vector3(), swing = { x: 0, y: 0 };
  const spinBy = (x, y) => { const len = Math.hypot(x, y); if (len > 1e-5) turn.premultiply(dq.setFromAxisAngle(axis.set(-y / len, x / len, 0), len / GLOBE)); }; // x, y: how far the surface moves, in scene units
  let hinted = false, grab = null, open = 0, stir = 0, hover = 0, hint = 0;
  /** Where a screen position falls around the Guardian, in scene units; null away from it or on something you press. */
  function around(e) {
    if (!place || still.matches || !canvas.isConnected || e.target.closest?.('a, button, input, textarea, select, label, summary, dialog, .slot, .panel, .page')) return null;
    const per = 3.65 / (place.s * size[1]), x = (e.clientX - place.x * size[0]) * per, y = ((place.y - drifted * 0.42) * size[1] - e.clientY) * per;
    return { x, y, per, on: Math.hypot(x, y) < GLOBE * 1.12 };
  }
  addEventListener('pointerdown', (e) => {
    const at = e.isPrimary && e.button === 0 && around(e);
    if (!at || !at.on) return;
    grab = { id: e.pointerId, x: e.clientX, y: e.clientY, per: at.per, at: e.timeStamp, live: e.pointerType === 'mouse' }; // a finger may only be about to scroll: wait for a real drag
    swing.x = swing.y = 0; points.uni.finger.value.set(at.x, at.y, points.uni.finger.value.z); aimFrom(at);
    if (grab.live) document.documentElement.dataset.grab = 'on';
  }, { passive: true });
  const aimFrom = (at) => { if (open < 0.05) { const l = Math.hypot(at.x, at.y) || 1; points.uni.from.value.set(at.x / l, at.y / l); } };
  addEventListener('pointermove', (e) => {
    if (!grab) {
      const at = e.pointerType === 'mouse' && around(e);
      hover = at && at.on ? 1 : 0;
      if (hover) points.uni.finger.value.set(at.x, at.y, points.uni.finger.value.z);
      if (hover) document.documentElement.dataset.grab = 'can'; else delete document.documentElement.dataset.grab;
      return;
    }
    if (e.pointerId !== grab.id) return;
    const dx = (e.clientX - grab.x) * grab.per, dy = (grab.y - e.clientY) * grab.per, dt = Math.max(0.004, (e.timeStamp - grab.at) / 1000);
    if (!grab.live) { if (Math.hypot(dx, dy) < 6 * grab.per) return; grab.live = true; }
    spinBy(dx, dy);
    const v = 1 - Math.exp(-dt * 25); swing.x += (dx / dt - swing.x) * v; swing.y += (dy / dt - swing.y) * v;
    grab.x = e.clientX; grab.y = e.clientY; grab.at = e.timeStamp;
    const f = points.uni.finger.value; f.x += dx; f.y += dy;
  }, { passive: true });
  const letGo = (e) => {
    if (!grab || e.pointerId !== grab.id) return;
    if (!grab.live || e.timeStamp - grab.at > 90) swing.x = swing.y = 0; // it had stopped before letting go
    const top = 14, v = Math.hypot(swing.x, swing.y); if (v > top) { swing.x *= top / v; swing.y *= top / v; }
    grab = null; delete document.documentElement.dataset.grab;
  };
  addEventListener('pointerup', letGo, { passive: true }); addEventListener('pointercancel', letGo, { passive: true });
  addEventListener('selectstart', (e) => { if (grab?.live) e.preventDefault(); });

  /* Three levels. A device that struggles loses scenery first, and never drops below 1.5 pixels per point. */
  const SHARP = [2, 1.75, 1.5];
  function setLevel(n) { level = n; floor.visible = n < 2; dust.visible = n < 1; fit(); }

  function fit() {
    if (!host) return;
    const w = host.clientWidth, hgt = host.clientHeight;
    if (!w || !hgt) return;
    aim(); if (!place) place = { ...want };
    const dpr = Math.min(devicePixelRatio || 1, SHARP[level]);
    renderer.setPixelRatio(dpr); renderer.setSize(w, hgt, false);
    uni.px.value = dpr; points.uni.px.value = dpr * hgt * 0.5;
    camera.aspect = w / hgt; size = [w, hgt]; frameIt();
    if (still.matches) settle();
  }
  /** Where CSS wants the Guardian on this stage; the camera glides there. */
  function aim() {
    const css = getComputedStyle(host), num = (k, d) => parseFloat(css.getPropertyValue(k)) || d;
    want = { x: num('--gx', 0.5), y: num('--gy', 0.5), s: num('--gs', 0.6) };
  }
  function frameIt() {
    const [w, hgt] = size;
    // distance at which the 3.65-unit shield fills the asked share of the height
    camera.userData.z = 3.65 / (2 * Math.tan((camera.fov * Math.PI) / 360) * place.s);
    camera.setViewOffset(w, hgt, (0.5 - place.x) * w, (0.5 - place.y + drifted * 0.42) * hgt, w, hgt);
    scene.background.offset.y = place.y - drifted * 0.42 - 0.6; // the horizon stays just under the Guardian
    scene.fog.near = camera.userData.z; scene.fog.far = camera.userData.z + 15;
  }
  const ro = new ResizeObserver(fit);
  const io = new IntersectionObserver((e) => { onScreen = e.at(-1).isIntersecting; });

  const V = new T.Vector3(), STEEL = new T.Color('#a7b7cd'), DEEP = new T.Color('#6f82a0');
  let time = 0;
  let lean = 0, nod = 0;
  function turnPoints(dt, k) {
    const u = points.uni, dragging = !!grab?.live, speed = Math.hypot(swing.x, swing.y);
    if (!dragging) { spinBy(swing.x * dt, swing.y * dt); const f = Math.exp(-dt * 1.9); swing.x *= f; swing.y *= f; }
    else if (performance.now() - grab.at > 60) { swing.x *= Math.exp(-dt * 12); swing.y *= Math.exp(-dt * 12); } // holding still
    hint = Math.max(0, hint - dt);
    const reading = mood === MOODS.scan, wide = !held && (dragging || speed > 0.9 || hint > 0 || reading);
    open += ((wide ? 1 : 0) - open) * (1 - Math.exp(-dt * (wide ? 5.5 : 3.6)));
    if (open < 0.004 && !wide) turn.identity();
    if (reading) spinBy(dt * 3, 0); else if (hint > 0) spinBy(dt * 1.6, 0);
    stir += (Math.min(1, speed / 9) - stir) * k;
    // the shield gives a little toward the drag, then comes back
    lean += ((dragging ? T.MathUtils.clamp(swing.x * 0.06, -0.5, 0.5) : 0) - lean) * k; nod += ((dragging ? T.MathUtils.clamp(-swing.y * 0.04, -0.3, 0.3) : 0) - nod) * k;
    const f = u.finger.value; f.z += ((dragging ? 1 : hover * 0.5) - f.z) * k;
    u.open.value = open; u.stir.value = stir; u.t.value = time; u.phase.value += dt * (1 + now.spin * 1.3); u.glow.value = Math.min(1, flash + lock);
    u.turn.value.setFromMatrix4(M4.makeRotationFromQuaternion(turn));
  }
  const M4 = new T.Matrix4();
  function step(dt) {
    time += dt;
    const k = 1 - Math.exp(-dt * 5), fast = 1 - Math.exp(-dt * 11);
    for (const p of ['spin', 'spread', 'wave', 'beat']) now[p] += (mood[p] - now[p]) * k;
    now.gap += (mood.gap - now.gap) * fast;
    tone.lerp(target, 1 - Math.exp(-dt * 7));
    flash *= Math.exp(-dt * 3.2); shake *= Math.exp(-dt * 5); lock += ((held ? 1 : 0) - lock) * fast;
    pointer.sx += (pointer.x - pointer.sx) * k; pointer.sy += (pointer.y - pointer.sy) * k;

    const pushed = host?.closest('dialog') ? 0 : drift; // the alarm has its own screen: the page behind it doesn't matter
    if (Math.abs(pushed - drifted) > 0.0005) { drifted += (pushed - drifted) * fast; frameIt(); }
    if (place && Math.abs(want.x - place.x) + Math.abs(want.y - place.y) + Math.abs(want.s - place.s) > 0.0005) { for (const p of ['x', 'y', 's']) place[p] += (want[p] - place[p]) * k; frameIt(); }
    const beat = 0.5 + 0.5 * Math.sin(time * now.beat * 2);
    body.rotation.set(-0.08 + nod + pointer.sy * 0.16 + Math.sin(time * 0.6) * 0.035, -0.34 + lean + pointer.sx * 0.42 + Math.sin(time * 0.45) * 0.1, Math.sin(time * 0.5) * 0.02);
    body.position.y = Math.sin(time * 0.9) * 0.07;
    shells.forEach((s, i) => { s.position.z = -(i + 1) * 0.55 * now.spread + Math.sin(time * 1.1 + i) * 0.04; });
    spinner.rotation.z -= now.spin * dt;
    const n = Math.max(0, Math.round(SEG * (1 - now.gap)));
    ringGeo.setDrawRange(0, n * RAD * 6);
    capA.visible = capB.visible = n < SEG;
    capA.position.set(0.74, 0, 0); capB.position.set(Math.cos((n / SEG) * TAU) * 0.74, Math.sin((n / SEG) * TAU) * 0.74, 0);
    core.position.set(pointer.sx * 0.1, -pointer.sy * 0.08, 0.05); // the eye follows the finger
    core.scale.setScalar(0.92 + beat * 0.16 + flash * 0.25);
    coreMat.emissiveIntensity = 1.15 + beat * 0.55 + flash * 1.6; ringMat.emissiveIntensity = 0.78 + flash * 0.9; seamMat.emissiveIntensity = 0.85 + beat * 0.4 + flash * 1.1;
    glow.material.opacity = 0.1 + beat * 0.06 + flash * 0.22; seamGlow.opacity = 0.42 + beat * 0.12 + flash * 0.4; ringGlow.opacity = 0.4 + flash * 0.4;
    rim.intensity = 3.5 + beat * 2 + flash * 14;
    orbits.forEach((o) => { o.userData.spin.rotation.z += o.userData.v * dt * (1 + now.spin * 0.35) * (1 - lock * 0.9); o.rotation.x += (1.12 * (1 - lock) + lock * 2.6 - o.rotation.x) * k; });
    metal.color.copy(STEEL).lerp(tone, 0.12 + lock * 0.3); darkMetal.color.copy(DEEP).lerp(tone, 0.08 + lock * 0.22); // the metal takes a little of the mood
    turnPoints(dt, k);
    uni.t.value = time; uni.amp.value = now.wave; uni.hit.value += dt * 0.55;
    dust.rotation.y = time * 0.012;

    for (const m of [...cards]) {
      const stop = m === held ? 0.5 : 2;
      m.t = Math.min(stop, m.t + dt * (m === held ? 0.5 : 0.21) * (m.t > 0.42 && m.t < 0.56 ? 0.5 : 1));
      if (m.t >= 0.5 && m.state === 'new') {
        m.paint(m === held ? 'bad' : 'ok');
        flash = 1; uni.hit.value = 0;
        if (m === held) { shake = 1; mood = MOODS.danger; target.set(mood.c); }
        m.wait?.(); m.wait = null;
      }
      if (m.t >= 0.9) { m.drop(); continue; }
      path.getPoint(m.t, V); m.g.position.copy(V);
      const near = m === held ? T.MathUtils.smoothstep(m.t, 0.4, 0.5) : 0;
      m.g.position.y += near * Math.sin(time * 1.6) * 0.05; m.g.position.z += near * 0.5;
      m.g.scale.setScalar((1 + near * 0.35) * (1 - T.MathUtils.smoothstep(m.t, 0.6, 0.88))); // checked cards are filed away
      m.g.rotation.set(0.1 + (m.t - 0.5) * 1.2, (0.5 - m.t) * 2.4 + near * pointer.sx * 0.3, (0.5 - m.t) * 0.9 + near * Math.sin(time * 34) * 0.03 * shake);
    }
    const z = camera.userData.z || 12;
    camera.position.set(pointer.sx * 0.35 + Math.sin(time * 47) * 0.12 * shake, 0.5 - pointer.sy * 0.2 + Math.cos(time * 53) * 0.12 * shake, z - lock * 0.5);
    camera.lookAt(0, 0.05, 0);
  }
  /** Reduced motion: jump to the finished pose and draw one frame. */
  function settle() { for (let i = 0; i < 60; i++) step(1 / 20); shake = flash = 0; step(0); renderer.render(scene, camera); }

  // Speed is judged over whole seconds of real frames. A covered or just-woken tab runs slowly on its own, so those seconds don't count.
  // Phones saving battery cap every page at 30 frames: if drawing less doesn't help, the cap is not ours, so the scenery comes back for good.
  let last = 0, sum = 0, count = 0, bad = 0, skip = false, before = 0, capped = false, good = 0, retries = 0;
  function judge(gap) {
    if (capped || gap > 120) { sum = count = 0; return; }
    sum += gap; count++;
    if (sum < 1500) return;
    const average = sum / count; sum = count = 0;
    if (before && average > before * 0.88 && average < 40) { capped = true; setLevel(0); return; }
    before = 0; bad = average > 22 ? bad + 1 : 0; good = average < 18.5 ? good + 1 : 0;
    if (level && good >= 4 && retries < 3) { good = 0; retries++; setLevel(level - 1); return; } // it was a passing hiccup: give the detail back
    if (bad >= 2 && level < 2) { bad = 1; before = average; setLevel(level + 1); }
  }
  renderer.setAnimationLoop((ms) => {
    if (still.matches || !host || !onScreen || document.hidden || !canvas.width) { last = ms; sum = count = 0; return; }
    if (drifted > 0.9 && (skip = !skip)) return; // scrolled away behind the page: every other frame is plenty
    const gap = ms - last; last = ms;
    if (drifted <= 0.9) judge(gap);
    step(Math.min(0.05, gap / 1000)); renderer.render(scene, camera);
  });

  // the graphics chip can take the context away: show the flat logo until it comes back
  canvas.addEventListener('webglcontextlost', () => host?.classList.remove('has-gl'));
  canvas.addEventListener('webglcontextrestored', () => host?.classList.add('has-gl'));

  if (navigator.deviceMemory <= 2 || navigator.connection?.saveData) level = 1;
  floor.visible = level < 2; dust.visible = level < 1;
  const warm = card({ title: '', value: '' }); // its shaders are prepared now, not when the first payment flies in
  const ready = renderer.compileAsync(scene, camera).catch(() => {}).then(() => warm.drop());

  return {
    canvas, ready,
    /** Leaving the bank screen: its cards don't follow. */
    clear() { held = null; cards.slice().forEach((c) => c.drop()); },
    attach(el) {
      if (el === host) return;
      if (host) { ro.unobserve(host); io.unobserve(host); host.classList.remove('has-gl'); }
      host = el; onScreen = true; // `place` is kept, so the camera travels from where it was
      if (!el) { canvas.remove(); return; }
      if (!hinted) { hinted = true; hint = 1.5; } // once, so people see that it opens
      el.prepend(canvas); el.classList.add('has-gl'); ro.observe(el); io.observe(el); fit();
    },
    /** The page scrolls past; the Guardian, further away, moves less. */
    scroll(v) { if (!still.matches) drift = v; },
    aim() { if (host) { aim(); if (still.matches) { place = { ...want }; frameIt(); settle(); } } },
    mood(name) { mood = MOODS[name] || MOODS.calm; target.set(mood.c); if (name !== 'calm' && name !== 'scan') { flash = 1; uni.hit.value = 0; } if (still.matches) { tone.copy(target); settle(); } },
    /** One movement goes by; resolves at the moment it is checked. */
    pass(label) { return new Promise((ok) => { if (still.matches || document.hidden || !host) return ok(); card(label).wait = ok; }); },
    /** A movement is caught and held in front of the ring; resolves when the ring shuts on it. */
    hold(label) { return new Promise((ok) => { cards.slice().forEach((c) => c.t < 0.5 && c.drop()); held = card(label); held.wait = ok; if (still.matches) { held.t = 0.5; settle(); } else if (document.hidden) held.t = 0.5; }); },
    release(okay) { if (!held) return; const c = held; held = null; if (okay) { c.paint('ok'); if (still.matches) c.drop(); } else { c.drop(); flash = 1; uni.hit.value = 0; } if (still.matches) settle(); },
  };
}
