/* ==========================================================================
   Catamaran3D — geometría procedural del catamarán + componente interactivo
   --------------------------------------------------------------------------
   El barco NO usa modelos externos: la geometría se genera por estaciones
   (secciones transversales) para que el casco tenga sheer, rocker y afinamiento
   reales en proa y popa. Así el visor pesa kilobytes y no descarga assets 3D.

   Ejes: X = través, Y = vertical, Z = eslora (proa en Z negativa).
   ========================================================================== */

import {
  perspective, lookAt, multiply4, cross3, normalize3,
  program, SKY_TOP, SKY_HORIZON, FOG, SUN_DIR,
  SKY_VS, SKY_FS, BOAT_VS, BOAT_FS, SEA_VS, SEA_FS,
} from './Catamaran3D-gl.js';

/* ---------- Paletas del visor: el mar sigue el tema de la página ---------- */
const PALETTES = {
  day: {
    skyTop: SKY_TOP,
    skyHorizon: SKY_HORIZON,
    fog: FOG,
    sun: SUN_DIR,
    deep: [0.035, 0.16, 0.21],
    shallow: [0.13, 0.42, 0.46],
  },
  night: {
    skyTop: [0.03, 0.08, 0.13],
    skyHorizon: [0.10, 0.24, 0.31],
    fog: [0.09, 0.20, 0.26],
    sun: [-0.30, 0.55, -0.42],
    deep: [0.012, 0.06, 0.09],
    shallow: [0.05, 0.20, 0.24],
  },
};

/* ---------- Dimensiones del barco (metros, catamarán de charter 12 m) ---------- */
const BOAT = {
  loa: 12.0,
  hullOffset: 2.95,
  hullHalfBeam: 0.55,
  freeboard: 1.15,
  draft: 0.95,
  mastHeight: 15.6,
  mastZ: -0.85,
};

const C_HULL = [0.94, 0.94, 0.92];
const C_ANTIFOUL = [0.15, 0.19, 0.21];
const C_BOOT = [0.06, 0.50, 0.47];
const C_TEAK = [0.62, 0.50, 0.35];
const C_GLASS = [0.13, 0.18, 0.20];
const C_MESH = [0.16, 0.17, 0.18];
const C_SAIL = [0.95, 0.93, 0.87];
const C_ALLOY = [0.70, 0.72, 0.74];

/* ---------- Acumulador de triángulos con normal plana ---------- */
class Mesh {
  constructor() {
    this.pos = [];
    this.nrm = [];
    this.col = [];
    this.transform = null;
  }

  setTransform(fn) {
    this.transform = fn;
  }

  tri(a, b, c, col) {
    if (this.transform) {
      a = this.transform(a);
      b = this.transform(b);
      c = this.transform(c);
    }
    const n = normalize3(cross3(
      [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
      [c[0] - a[0], c[1] - a[1], c[2] - a[2]],
    ));
    this.pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    this.nrm.push(n[0], n[1], n[2], n[0], n[1], n[2], n[0], n[1], n[2]);
    this.col.push(col[0], col[1], col[2], col[0], col[1], col[2], col[0], col[1], col[2]);
  }

  quad(a, b, c, d, col) {
    this.tri(a, b, c, col);
    this.tri(a, c, d, col);
  }

  get count() {
    return this.pos.length / 3;
  }
}

function hullSection(t, side) {
  const arc = Math.sin(Math.PI * t);
  const halfW = BOAT.hullHalfBeam * Math.pow(Math.max(arc, 0.0001), 0.55) + 0.055;
  const yDeck = BOAT.freeboard + 0.44 * Math.pow(Math.max(arc, 0.0001), 1.7);
  const yKeel = -BOAT.draft * Math.pow(Math.max(arc, 0.0001), 0.42) - 0.05;
  return { cx: side * BOAT.hullOffset, halfW, yDeck, yKeel };
}

function sectionPoint(sec, theta) {
  const drop = sec.yDeck - sec.yKeel;
  return [
    sec.cx + sec.halfW * Math.cos(theta),
    sec.yDeck - drop * Math.pow(Math.sin(theta), 0.72),
  ];
}

// Giro alrededor del eje vertical del palo: amollar la botavara es lo que hace
// legible la mayor, igual que en cualquier foto real de navegación
function sheetMain(p, pivotZ, angle) {
  const dz = p[2] - pivotZ;
  return [
    p[0] * Math.cos(angle) + dz * Math.sin(angle),
    p[1],
    pivotZ - p[0] * Math.sin(angle) + dz * Math.cos(angle),
  ];
}

function hullColorAt(y) {
  if (y < 0.06) return C_ANTIFOUL;
  if (y < 0.26) return C_BOOT;
  return C_HULL;
}

function buildHull(mesh, side) {
  const STATIONS = 42;
  const CROSS = 15;
  const zAt = (t) => BOAT.loa * (0.5 - t);

  let prev = null;
  for (let i = 0; i <= STATIONS; i++) {
    const t = i / STATIONS;
    const sec = hullSection(t, side);
    const z = zAt(t);
    const ring = [];
    for (let j = 0; j < CROSS; j++) {
      const theta = (Math.PI * j) / (CROSS - 1);
      const [x, y] = sectionPoint(sec, theta);
      ring.push([x, y, z]);
    }

    if (prev) {
      for (let j = 0; j < CROSS - 1; j++) {
        const a = prev[j];
        const b = prev[j + 1];
        const c = ring[j + 1];
        const d = ring[j];
        const yAvg = (a[1] + b[1] + c[1] + d[1]) / 4;
        const col = hullColorAt(yAvg);
        if (side > 0) {
          mesh.quad(a, b, c, d, col);
        } else {
          mesh.quad(d, c, b, a, col);
        }
      }
    }
    prev = ring;
  }

  // Cubierta: cierra el casco entre los dos cantos de regala
  const DECK_STATIONS = 40;
  for (let i = 0; i < DECK_STATIONS; i++) {
    const t0 = i / DECK_STATIONS;
    const t1 = (i + 1) / DECK_STATIONS;
    const s0 = hullSection(t0, side);
    const s1 = hullSection(t1, side);
    const z0 = zAt(t0);
    const z1 = zAt(t1);
    const p0 = [s0.cx - s0.halfW, s0.yDeck, z0];
    const p1 = [s0.cx + s0.halfW, s0.yDeck, z0];
    const p2 = [s1.cx + s1.halfW, s1.yDeck, z1];
    const p3 = [s1.cx - s1.halfW, s1.yDeck, z1];
    if (side > 0) {
      mesh.quad(p0, p3, p2, p1, C_TEAK);
    } else {
      mesh.quad(p1, p2, p3, p0, C_TEAK);
    }
  }
}

function buildBox(mesh, x0, x1, y0, y1, z0, z1, colSide, colTop) {
  const A = [x0, y0, z0];
  const B = [x1, y0, z0];
  const C = [x1, y0, z1];
  const D = [x0, y0, z1];
  const E = [x0, y1, z0];
  const F = [x1, y1, z0];
  const G = [x1, y1, z1];
  const H = [x0, y1, z1];
  mesh.quad(E, F, G, H, colTop);
  mesh.quad(A, D, C, B, colSide);
  mesh.quad(A, B, F, E, colSide);
  mesh.quad(B, C, G, F, colSide);
  mesh.quad(C, D, H, G, colSide);
  mesh.quad(D, A, E, H, colSide);
}

function buildCylinder(mesh, cx, cz, y0, y1, r0, r1, seg, col) {
  const ring = (y, r) => {
    const out = [];
    for (let j = 0; j < seg; j++) {
      const a = (2 * Math.PI * j) / seg;
      out.push([cx + Math.cos(a) * r, y, cz + Math.sin(a) * r]);
    }
    return out;
  };
  const low = ring(y0, r0);
  const high = ring(y1, r1);
  for (let j = 0; j < seg; j++) {
    const k = (j + 1) % seg;
    mesh.quad(low[j], low[k], high[k], high[j], col);
  }
}

function buildTrampoline(mesh) {
  const N = 7;
  const zBow = -5.5;
  const zAft = -1.7;
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      const u0 = i / N;
      const u1 = (i + 1) / N;
      const v0 = j / N;
      const v1 = (j + 1) / N;
      const pt = (u, v) => {
        const x = -BOAT.hullOffset + 0.10 + u * (BOAT.hullOffset * 2 - 0.20);
        const z = zBow + v * (zAft - zBow);
        const sag = 0.16 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v);
        return [x, 1.02 - sag, z];
      };
      mesh.quad(pt(u0, v0), pt(u1, v0), pt(u1, v1), pt(u0, v1), C_MESH);
    }
  }
}

function buildSail(mesh, tack, head, clew, camber, col) {
  const NU = 8;
  const NV = 9;
  const pt = (s, t) => {
    const alongLuff = [
      tack[0] + (head[0] - tack[0]) * s,
      tack[1] + (head[1] - tack[1]) * s,
      tack[2] + (head[2] - tack[2]) * s,
    ];
    const foot = [
      tack[0] + (clew[0] - tack[0]) * (1 - s),
      tack[1] + (clew[1] - tack[1]) * (1 - s),
      tack[2] + (clew[2] - tack[2]) * (1 - s),
    ];
    const base = [
      alongLuff[0] + (foot[0] - alongLuff[0]) * t,
      alongLuff[1] + (foot[1] - alongLuff[1]) * t,
      alongLuff[2] + (foot[2] - alongLuff[2]) * t,
    ];
    // Bolso real: máxima curvatura a media altura, se apaga en el puño
    const billow = camber * Math.sin(Math.PI * t) * (1 - 0.42 * s);
    return [base[0] + billow, base[1] + billow * 0.10, base[2]];
  };
  for (let i = 0; i < NU; i++) {
    for (let j = 0; j < NV; j++) {
      const s0 = i / NU;
      const s1 = (i + 1) / NU;
      const t0 = j / NV;
      const t1 = (j + 1) / NV;
      mesh.quad(pt(s0, t0), pt(s0, t1), pt(s1, t1), pt(s1, t0), col);
    }
  }
}

// Línea de guardia: candeleros, dos cables tensos y púlpitos. Es lo que hace
// que el barco se lea como embarcación real y no como una maqueta flotando
function buildRails(mesh) {
  const baseY = 1.52;
  const topY = 2.22;
  const midY = 1.88;
  const zBow = -5.10;
  const zStern = 4.65;

  for (const side of [1, -1]) {
    const x = side * (BOAT.hullOffset + 0.44);

    for (let z = zBow; z <= zStern + 0.001; z += 1.05) {
      buildCylinder(mesh, x, z, baseY, topY, 0.024, 0.020, 6, C_ALLOY);
    }

    buildBox(mesh, x - 0.022, x + 0.022, topY - 0.05, topY, zBow, zStern, C_ALLOY, C_ALLOY);
    buildBox(mesh, x - 0.018, x + 0.018, midY - 0.04, midY, zBow, zStern, C_ALLOY, C_ALLOY);

    buildBox(mesh, x - 0.026, x + 0.026, baseY, topY, zBow - 0.62, zBow, C_ALLOY, C_ALLOY);
    buildBox(mesh, x - 0.026, x + 0.026, baseY, topY, zStern, zStern + 0.42, C_ALLOY, C_ALLOY);
  }

  buildBox(
    mesh,
    -(BOAT.hullOffset + 0.44), BOAT.hullOffset + 0.44,
    topY - 0.05, topY,
    zBow - 0.62, zBow - 0.56,
    C_ALLOY, C_ALLOY,
  );
}

function buildBoat() {
  const m = new Mesh();

  buildHull(m, 1);
  buildHull(m, -1);

  // Puente y caseta: el volumen que da lectura de "catamarán" desde el agua
  buildBox(m, -2.35, 2.35, 0.96, 1.30, -1.65, 3.30, C_HULL, C_TEAK);
  buildBox(m, -1.75, 1.75, 1.30, 2.02, -0.55, 2.35, C_HULL, C_HULL);
  buildBox(m, -1.77, 1.77, 1.55, 1.87, -0.40, 1.05, C_GLASS, C_GLASS);
  buildBox(m, -1.77, 1.77, 1.55, 1.87, 1.20, 2.20, C_GLASS, C_GLASS);

  buildTrampoline(m);
  buildRails(m);

  // Palo, botavara y cruceta
  buildCylinder(m, 0, BOAT.mastZ, 1.28, BOAT.mastHeight, 0.115, 0.055, 10, C_ALLOY);
  // Crucetas a media altura del palo, siempre athwartships
  buildBox(m, -1.60, 1.60, 7.00, 7.10, BOAT.mastZ - 0.05, BOAT.mastZ + 0.05, C_ALLOY, C_ALLOY);
  buildBox(m, -0.05, 0.05, 7.10, 7.30, BOAT.mastZ - 1.90, BOAT.mastZ + 1.90, C_ALLOY, C_ALLOY);

  // Aparejo amollado 32 grados a estribor: la mayor presenta superficie
  const SHEET = 0.56;
  m.setTransform((p) => sheetMain(p, BOAT.mastZ, SHEET));

  // Botavara: viga longitudinal desde el palo hasta el puño de escota
  buildBox(m, -0.065, 0.065, 2.14, 2.27, BOAT.mastZ, 4.10, C_ALLOY, C_ALLOY);

  // Mayor: puño de amura en el palo, puño de escota sobre la botavara
  buildSail(
    m,
    [0, 2.42, BOAT.mastZ],
    [0, BOAT.mastHeight - 0.25, BOAT.mastZ],
    [0, 2.42, 4.10],
    0.72,
    C_SAIL,
  );
  m.setTransform(null);

  // Foque: gratil desde el puente de proa hasta el tope del palo
  buildSail(
    m,
    [0, 1.10, -5.65],
    [0, BOAT.mastHeight - 0.95, BOAT.mastZ - 0.10],
    [0, 1.35, -2.30],
    0.58,
    C_SAIL,
  );

  return {
    pos: new Float32Array(m.pos),
    nrm: new Float32Array(m.nrm),
    col: new Float32Array(m.col),
    count: m.count,
  };
}

function buildSea(extent, segments) {
  const pos = [];
  const idx = [];
  const step = (extent * 2) / segments;
  for (let j = 0; j <= segments; j++) {
    for (let i = 0; i <= segments; i++) {
      pos.push(-extent + i * step, -extent + j * step);
    }
  }
  const row = segments + 1;
  for (let j = 0; j < segments; j++) {
    for (let i = 0; i < segments; i++) {
      const a = j * row + i;
      idx.push(a, a + 1, a + row + 1, a, a + row + 1, a + row);
    }
  }
  return { pos: new Float32Array(pos), idx: new Uint32Array(idx) };
}

/* ---------- Etiquetas accesibles con respaldo en español ---------- */
const FALLBACK = {
  title: 'El catamarán en navegación',
  hint: 'Arrastra para girar. Usa las flechas cuando el visor esté enfocado.',
  rotateLeft: 'Girar a babor',
  rotateRight: 'Girar a estribor',
  zoomIn: 'Acercar',
  zoomOut: 'Alejar',
  reset: 'Vista inicial',
  fallback: 'Vista del catamarán no disponible en este navegador.',
};

export class Catamaran3D {
  constructor(container, translations, lang) {
    this.container = container;
    this.canvas = container.querySelector('canvas');
    this.lang = lang || 'es';
    this.strings = { ...FALLBACK, ...collectStrings(translations, this.lang) };
    this.reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.running = false;
    this.visible = false;
    this.time = 0.85;
    this.yaw = 2.34;
    this.pitch = 0.17;
    this.radius = 29;
    this.gl = null;
    this.raf = 0;
    this.lastFrame = 0;
    this.pendingRender = false;

    this.onPointerDown = this.onPointerDown.bind(this);
    this.onPointerMove = this.onPointerMove.bind(this);
    this.onPointerUp = this.onPointerUp.bind(this);
    this.onKeyDown = this.onKeyDown.bind(this);
    this.onVisibility = this.onVisibility.bind(this);
    this.onContextLost = this.onContextLost.bind(this);
    this.frame = this.frame.bind(this);
  }

  init() {
    if (!this.canvas) return this;
    if (!this.setupGL()) {
      this.container.classList.add('catamaran3d--fallback');
      return this;
    }
    this.bind();
    this.applyStrings();
    this.observe();
    this.container.classList.add('has-gl');
    return this;
  }

  setupGL() {
    const gl = this.canvas.getContext('webgl2', {
      antialias: true,
      alpha: false,
      depth: true,
      powerPreference: 'high-performance',
    });
    if (!gl) return false;
    this.gl = gl;
    this.canvas.addEventListener('webglcontextlost', this.onContextLost, false);

    try {
      this.skyProg = program(gl, SKY_VS, SKY_FS);
      this.boatProg = program(gl, BOAT_VS, BOAT_FS);
      this.seaProg = program(gl, SEA_VS, SEA_FS);
    } catch (error) {
      console.warn(error.message);
      return false;
    }

    this.skyQuad = this.makeBuffer([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]);
    this.skyLoc = {
      aPos: gl.getAttribLocation(this.skyProg, 'aPos'),
      uTop: gl.getUniformLocation(this.skyProg, 'uTop'),
      uHorizon: gl.getUniformLocation(this.skyProg, 'uHorizon'),
    };

    const boat = buildBoat();
    this.boatCount = boat.count;
    this.boatPos = this.makeBuffer(boat.pos);
    this.boatNrm = this.makeBuffer(boat.nrm);
    this.boatCol = this.makeBuffer(boat.col);
    this.boatLoc = {
      aPos: gl.getAttribLocation(this.boatProg, 'aPos'),
      aNormal: gl.getAttribLocation(this.boatProg, 'aNormal'),
      aColor: gl.getAttribLocation(this.boatProg, 'aColor'),
      uViewProj: gl.getUniformLocation(this.boatProg, 'uViewProj'),
      uSun: gl.getUniformLocation(this.boatProg, 'uSun'),
      uEye: gl.getUniformLocation(this.boatProg, 'uEye'),
      uFog: gl.getUniformLocation(this.boatProg, 'uFog'),
      uBob: gl.getUniformLocation(this.boatProg, 'uBob'),
    };

    const sea = buildSea(90, 120);
    this.seaPos = this.makeBuffer(sea.pos);
    this.seaIdx = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.seaIdx);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, sea.idx, gl.STATIC_DRAW);
    this.seaIndexCount = sea.idx.length;
    this.seaLoc = {
      aXZ: gl.getAttribLocation(this.seaProg, 'aXZ'),
      uViewProj: gl.getUniformLocation(this.seaProg, 'uViewProj'),
      uTime: gl.getUniformLocation(this.seaProg, 'uTime'),
      uSun: gl.getUniformLocation(this.seaProg, 'uSun'),
      uEye: gl.getUniformLocation(this.seaProg, 'uEye'),
      uFog: gl.getUniformLocation(this.seaProg, 'uFog'),
      uDeep: gl.getUniformLocation(this.seaProg, 'uDeep'),
      uShallow: gl.getUniformLocation(this.seaProg, 'uShallow'),
    };

    gl.enable(gl.DEPTH_TEST);
    // Sin culling: el casco se genera por estaciones y las velas necesitan
    // ser visibles desde sotavento y barlovento.
    gl.disable(gl.CULL_FACE);
    gl.clearColor(FOG[0], FOG[1], FOG[2], 1);
    return true;
  }

  makeBuffer(data) {
    const gl = this.gl;
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    return buf;
  }

  bind() {
    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    this.canvas.addEventListener('pointermove', this.onPointerMove);
    this.canvas.addEventListener('pointerup', this.onPointerUp);
    this.canvas.addEventListener('pointercancel', this.onPointerUp);
    this.canvas.addEventListener('keydown', this.onKeyDown);
    document.addEventListener('visibilitychange', this.onVisibility);
    this.container.querySelectorAll('[data-viewer-action]').forEach((btn) => {
      btn.addEventListener('click', () => this.action(btn.dataset.viewerAction));
    });
  }

  observe() {
    if (typeof IntersectionObserver === 'function') {
      this.io = new IntersectionObserver((entries) => {
        for (const entry of entries) {
          this.visible = entry.isIntersecting;
          if (this.visible) this.start();
          else this.stop();
        }
      }, { rootMargin: '160px 0px', threshold: 0.01 });
      this.io.observe(this.canvas);
      return;
    }
    this.visible = true;
    this.start();
  }

  palette() {
    if (!this.darkQuery) {
      this.darkQuery = window.matchMedia('(prefers-color-scheme: dark)');
      this.onSchemeChange = () => {
        this.container.classList.toggle('is-night', this.darkQuery.matches);
        if (this.reduced.matches || !this.running) this.render();
      };
      this.darkQuery.addEventListener?.('change', this.onSchemeChange);
    }
    return PALETTES[this.darkQuery.matches ? 'night' : 'day'];
  }

  applyStrings() {
    const { strings, canvas, container } = this;
    canvas.setAttribute('aria-label', strings.title);
    const hint = container.querySelector('[data-viewer-hint]');
    if (hint) hint.textContent = strings.hint;
    const labels = {
      'rotate-left': strings.rotateLeft,
      'rotate-right': strings.rotateRight,
      'zoom-in': strings.zoomIn,
      'zoom-out': strings.zoomOut,
      reset: strings.reset,
    };
    container.querySelectorAll('[data-viewer-action]').forEach((btn) => {
      const label = labels[btn.dataset.viewerAction];
      if (!label) return;
      btn.setAttribute('aria-label', label);
      btn.setAttribute('title', label);
    });
  }

  updateLanguage(lang) {
    this.lang = lang;
    this.applyStrings();
  }

  start() {
    if (this.running || !this.gl) return;
    this.running = true;
    if (this.reduced.matches) {
      this.render();
      return;
    }
    this.lastFrame = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  stop() {
    this.running = false;
    if (this.raf) {
      cancelAnimationFrame(this.raf);
      this.raf = 0;
    }
  }

  frame(now) {
    if (!this.running) return;
    const dt = Math.min((now - this.lastFrame) / 1000, 0.05);
    this.lastFrame = now;
    this.time += dt;
    // Autorrotación lenta sólo si nadie está arrastrando: el visor se lee vivo
    if (!this.dragging) this.yaw += dt * 0.055;
    this.render();
    this.raf = requestAnimationFrame(this.frame);
  }

  onVisibility() {
    if (document.hidden) this.stop();
    else if (this.visible) this.start();
  }

  onContextLost(event) {
    event.preventDefault();
    this.stop();
    this.container.classList.add('catamaran3d--fallback');
  }

  onPointerDown(event) {
    this.dragging = true;
    this.dragX = event.clientX;
    this.dragY = event.clientY;
    this.canvas.setPointerCapture?.(event.pointerId);
    this.canvas.focus({ preventScroll: true });
  }

  onPointerMove(event) {
    if (!this.dragging) return;
    const dx = event.clientX - this.dragX;
    const dy = event.clientY - this.dragY;
    this.dragX = event.clientX;
    this.dragY = event.clientY;
    this.yaw -= dx * 0.006;
    this.pitch = clamp(this.pitch + dy * 0.004, -0.02, 0.62);
    if (this.reduced.matches) this.render();
  }

  onPointerUp(event) {
    this.dragging = false;
    this.canvas.releasePointerCapture?.(event.pointerId);
  }

  onKeyDown(event) {
    const keys = {
      ArrowLeft: () => { this.yaw += 0.12; },
      ArrowRight: () => { this.yaw -= 0.12; },
      ArrowUp: () => { this.pitch = clamp(this.pitch + 0.06, -0.02, 0.62); },
      ArrowDown: () => { this.pitch = clamp(this.pitch - 0.06, -0.02, 0.62); },
      '+': () => { this.radius = clamp(this.radius - 2, 11, 46); },
      '-': () => { this.radius = clamp(this.radius + 2, 11, 46); },
    };
    const handler = keys[event.key];
    if (!handler) return;
    event.preventDefault();
    handler();
    if (this.reduced.matches) this.render();
  }

  action(name) {
    switch (name) {
    case 'rotate-left': this.yaw += 0.24; break;
    case 'rotate-right': this.yaw -= 0.24; break;
    case 'zoom-in': this.radius = clamp(this.radius - 3, 11, 46); break;
    case 'zoom-out': this.radius = clamp(this.radius + 3, 11, 46); break;
    case 'reset':
      this.yaw = 0.62;
      this.pitch = 0.20;
      this.radius = 27;
      break;
    default: return;
    }
    if (this.reduced.matches || !this.running) this.render();
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width * dpr));
    const h = Math.max(1, Math.round(rect.height * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
      return true;
    }
    return false;
  }

  render() {
    const gl = this.gl;
    if (!gl) return;
    this.resize();
    const aspect = this.canvas.width / Math.max(1, this.canvas.height);
    const eye = [
      Math.cos(this.pitch) * Math.sin(this.yaw) * this.radius,
      1.5 + Math.sin(this.pitch) * this.radius,
      Math.cos(this.pitch) * Math.cos(this.yaw) * this.radius,
    ];
    const target = [0, 3.5, 0];
    const proj = perspective((46 * Math.PI) / 180, aspect, 0.5, 400);
    const view = lookAt(eye, target, [0, 1, 0]);
    const viewProj = multiply4(proj, view);

    const pal = this.palette();

    // El borrado sigue el tema: si el cielo no llegara a dibujarse, el fondo
    // del visor nunca destaca sobre la página
    gl.clearColor(pal.fog[0], pal.fog[1], pal.fog[2], 1);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    // Cielo (sin profundidad)
    gl.depthMask(false);
    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(this.skyProg);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.skyQuad);
    gl.enableVertexAttribArray(this.skyLoc.aPos);
    gl.vertexAttribPointer(this.skyLoc.aPos, 2, gl.FLOAT, false, 0, 0);
    gl.uniform3fv(this.skyLoc.uTop, pal.skyTop);
    gl.uniform3fv(this.skyLoc.uHorizon, pal.skyHorizon);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);

    // Mar
    gl.useProgram(this.seaProg);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.seaPos);
    gl.enableVertexAttribArray(this.seaLoc.aXZ);
    gl.vertexAttribPointer(this.seaLoc.aXZ, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.seaIdx);
    gl.uniformMatrix4fv(this.seaLoc.uViewProj, false, viewProj);
    gl.uniform1f(this.seaLoc.uTime, this.time);
    gl.uniform3fv(this.seaLoc.uSun, pal.sun);
    gl.uniform3fv(this.seaLoc.uEye, eye);
    gl.uniform3fv(this.seaLoc.uFog, pal.fog);
    gl.uniform3fv(this.seaLoc.uDeep, pal.deep);
    gl.uniform3fv(this.seaLoc.uShallow, pal.shallow);
    gl.drawElements(gl.TRIANGLES, this.seaIndexCount, gl.UNSIGNED_INT, 0);

    // Casco, cubierta, aparejo
    gl.useProgram(this.boatProg);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.boatPos);
    gl.enableVertexAttribArray(this.boatLoc.aPos);
    gl.vertexAttribPointer(this.boatLoc.aPos, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.boatNrm);
    gl.enableVertexAttribArray(this.boatLoc.aNormal);
    gl.vertexAttribPointer(this.boatLoc.aNormal, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.boatCol);
    gl.enableVertexAttribArray(this.boatLoc.aColor);
    gl.vertexAttribPointer(this.boatLoc.aColor, 3, gl.FLOAT, false, 0, 0);
    gl.uniformMatrix4fv(this.boatLoc.uViewProj, false, viewProj);
    gl.uniform3fv(this.boatLoc.uSun, pal.sun);
    gl.uniform3fv(this.boatLoc.uEye, eye);
    gl.uniform3fv(this.boatLoc.uFog, pal.fog);
    gl.uniform3f(
      this.boatLoc.uBob,
      0,
      Math.sin(this.time * 1.15) * 0.055 + Math.sin(this.time * 0.63 + 1.4) * 0.03,
      0,
    );
    gl.drawArrays(gl.TRIANGLES, 0, this.boatCount);
  }

  destroy() {
    this.stop();
    this.io?.disconnect();
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.canvas?.removeEventListener('webglcontextlost', this.onContextLost);
    const gl = this.gl;
    if (!gl) return;
    [this.boatPos, this.boatNrm, this.boatCol, this.seaPos, this.seaIdx, this.skyQuad]
      .forEach((buf) => buf && gl.deleteBuffer(buf));
    [this.skyProg, this.boatProg, this.seaProg].forEach((p) => p && gl.deleteProgram(p));
    this.gl = null;
  }
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function collectStrings(translations, lang) {
  const bag = translations?.[lang]?.viewer3d || translations?.viewer3d || {};
  const out = {};
  for (const key of Object.keys(FALLBACK)) {
    if (typeof bag[key] === 'string' && bag[key].trim()) out[key] = bag[key];
  }
  return out;
}

// Expuesto para la verificación de geometría en pruebas (sin DOM ni WebGL)
export { buildBoat, buildSea, BOAT };
