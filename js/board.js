// Hracia plocha: vykreslenie zápaliek v SVG, drag & drop (myš aj dotyk cez Pointer Events),
// otáčanie, prichytávanie k pozíciám a kontrola riešenia.

import { svgEl as el, matchShape, gridPoints, toPlace, GRID_DOT_RADIUS, BOARD_RADIUS } from './shapes.js';

export const ROTATE_STEP = 30;   // krok otočenia v stupňoch (tlačidlá aj Q/E)
const SNAP_DISTANCE = 0.45;      // do akej vzdialenosti sa zápalka prichytí k pozícii
const SNAP_ANGLE = 20;           // povolený rozdiel uhla pri prichytení
const ROTATE_SNAP_DISTANCE = 0.3; // po otočení sa prichytí len k pozícii s takmer rovnakým stredom
const ROTATE_SNAP_ANGLE = 1;     // ... a presne s novým uhlom
const DRAG_THRESHOLD = 0.08;     // menší pohyb = ťuknutie, nie ťahanie
const DOUBLE_TAP_MS = 350;
// šípky presúvajú zápalku z miesta na miesto (voľný posun by sa aj tak prichytil späť)
const KEY_DIRECTIONS = { ArrowLeft: { x: -1, y: 0 }, ArrowRight: { x: 1, y: 0 }, ArrowUp: { x: 0, y: -1 }, ArrowDown: { x: 0, y: 1 } };
const KEY_MIN_STEP = 0.05;       // bližšia poloha sa nepočíta ako posun
const KEY_SIDE_WEIGHT = 2;       // odchýlka do strany sa trestá viac ako vzdialenosť v smere šípky
const EDGE_MARGIN = 0.2;         // ťahaná zápalka nevyjde z plochy
const BOTTOM_MARGIN = 0.3;       // položená zápalka zostane nad spodným okrajom plochy
const TRAY_GAP = 0.2;            // medzera medzi plochou a odkladacím priestorom
const TRAY_HEIGHT = 2.2;
const TRAY_LABEL = { x: 0.3, y: 0.45 };
const TRAY_SLOT = { x: 0.6, y: 1.35, spacing: 0.4, angle: 90 };  // zápalky v odkladacom priestore stoja vedľa seba
const POS_TOLERANCE = 0.12;      // tolerancia pri kontrole riešenia
const ANGLE_TOLERANCE = 5;
const SOLUTION_ANIMATION_MS = 1100;

// Rozdiel uhlov zápaliek – zápalka otočená o 180° leží na rovnakom mieste
function angleDiff(a, b) {
  const d = Math.abs((((a - b) % 180) + 180) % 180);
  return Math.min(d, 180 - d);
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

// cieľový uhol pootočený o násobok 180° tak, aby hlavička zostala na tej istej strane
// (zápalka otočená o 180° zaberá to isté miesto)
function keepHeadDirection(current, target) {
  return target + Math.round((current - target) / 180) * 180;
}

// zápalka leží na danej polohe (s toleranciou)
function samePlace(match, place) {
  return distance(match, place) < POS_TOLERANCE && angleDiff(match.a, place.a) < ANGLE_TOLERANCE;
}

export class Board {
  constructor(svg, { onChange, onSelect }) {
    this.svg = svg;
    this.onChange = onChange;
    this.onSelect = onSelect;
    this.task = null;
    this.matches = [];
    this.selected = null;
    this.locked = false;
    this.drag = null;
    this.lastTap = { id: null, time: 0 };
    this.animation = null;
    document.addEventListener('keydown', (e) => this.keyDown(e));
  }

  // ---------- Načítanie úlohy ----------

  load(task) {
    this.task = task;
    const b = task.board;
    this.area = { x: b.x, y: b.y, width: b.width, height: b.height };
    this.tray = task.mode === 'remove'
      ? { x: b.x, y: b.y + b.height + TRAY_GAP, width: b.width, height: TRAY_HEIGHT }
      : null;
    this.view = {
      x: b.x,
      y: b.y,
      width: b.width,
      height: b.height + (this.tray ? TRAY_GAP + TRAY_HEIGHT : 0)
    };
    // JSON trojice [x, y, a] -> polohy { x, y, a }
    this.start = task.matches.map(toPlace);
    this.solutions = task.solutions.map((s) => ({ label: s.label, places: s.matches.map(toPlace) }));
    // polohy, ku ktorým sa zápalka prichytáva = všetky polohy zo zadania a z riešení
    const seen = new Set();
    this.slots = [this.start, ...this.solutions.map((s) => s.places)].flat().filter((p) => {
      const key = `${p.x},${p.y},${p.a}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    this.reset();
  }

  reset() {
    this.stopAnimation();
    this.locked = false;
    this.matches = this.start.map((place, i) => ({ id: i, ...place, inTray: false }));
    this.select(null);
    this.build();
  }

  // ---------- Vykreslenie ----------

  build() {
    const { x, y, width, height } = this.view;
    this.svg.replaceChildren();
    this.svg.setAttribute('viewBox', `${x} ${y} ${width} ${height}`);

    this.svg.append(el('rect', { class: 'board-bg', x, y, width: this.area.width, height: this.area.height, rx: BOARD_RADIUS }));
    if (this.task.grid) this.svg.append(this.buildGrid(this.task.grid));
    if (this.tray) {
      const t = this.tray;
      this.svg.append(el('rect', { class: 'tray', x: t.x, y: t.y, width: t.width, height: t.height, rx: BOARD_RADIUS }));
      const label = el('text', { class: 'tray-label', x: t.x + TRAY_LABEL.x, y: t.y + TRAY_LABEL.y });
      label.textContent = 'Odkladací priestor – sem ťahaj odobraté zápalky';
      this.svg.append(label);
    }

    this.layer = el('g', { class: 'matches' });
    this.svg.append(this.layer);
    this.matches.forEach((m) => this.layer.append(this.createMatch(m)));
  }

  buildGrid(grid) {
    const g = el('g', { class: 'grid' });
    gridPoints(grid).forEach(({ x, y }) => g.append(el('circle', { cx: x, cy: y, r: GRID_DOT_RADIUS })));
    return g;
  }

  createMatch(m) {
    const g = el('g', { class: 'match', tabindex: '0', role: 'button', 'aria-label': `Zápalka ${m.id + 1}` });
    const [stick, head] = matchShape('match-stick', 'match-head');
    g.append(
      el('rect', { class: 'match-hit', x: -0.5, y: -0.17, width: 1, height: 0.34 }),         // väčšia plocha na chytenie prstom
      el('rect', { class: 'match-glow', x: -0.52, y: -0.11, width: 1.04, height: 0.22, rx: 0.11 }),
      stick,
      el('rect', { class: 'match-shine', x: -0.45, y: -0.035, width: 0.82, height: 0.025, rx: 0.012 }),
      head
    );
    m.node = g;
    this.position(m);
    g.addEventListener('pointerdown', (e) => this.pointerDown(e, m));
    g.addEventListener('focus', () => this.select(m));
    return g;
  }

  position(m) {
    m.node.setAttribute('transform', `translate(${m.x} ${m.y}) rotate(${m.a})`);
  }

  // ---------- Výber a otáčanie ----------

  select(m) {
    if (this.selected && this.selected.node) this.selected.node.classList.remove('selected');
    this.selected = m;
    if (m) m.node.classList.add('selected');
    if (this.onSelect) this.onSelect(m !== null && !this.locked);
  }

  rotateSelected(step) {
    if (!this.selected || this.locked || this.selected.inTray) return;
    const m = this.selected;
    m.a = (m.a + step + 360) % 360;
    // po otočení sa skúsi prichytiť k pozícii s rovnakým stredom
    const slot = this.findSlot(m, ROTATE_SNAP_DISTANCE, ROTATE_SNAP_ANGLE);
    if (slot) {
      m.x = slot.x;
      m.y = slot.y;
    }
    this.position(m);
    this.changed();
  }

  // ---------- Drag & drop ----------

  toBoard(e) {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(this.svg.getScreenCTM().inverse());
    return { x: p.x, y: p.y };
  }

  pointerDown(e, m) {
    if (this.locked || e.button > 0) return;
    e.preventDefault();
    const p = this.toBoard(e);
    this.layer.append(m.node);          // presunutá zápalka je navrchu (pred zachytením ukazovateľa)
    m.node.setPointerCapture(e.pointerId);
    this.select(m);
    this.drag = { m, pointerId: e.pointerId, dx: m.x - p.x, dy: m.y - p.y, start: p, moved: false };
    const move = (ev) => this.pointerMove(ev);
    const up = () => {
      m.node.removeEventListener('pointermove', move);
      m.node.removeEventListener('pointerup', up);
      m.node.removeEventListener('pointercancel', up);
      this.pointerUp();
    };
    m.node.addEventListener('pointermove', move);
    m.node.addEventListener('pointerup', up);
    m.node.addEventListener('pointercancel', up);
  }

  pointerMove(e) {
    const d = this.drag;
    if (!d || e.pointerId !== d.pointerId) return;
    const p = this.toBoard(e);
    if (!d.moved && distance(p, d.start) < DRAG_THRESHOLD) return;
    d.moved = true;
    d.m.node.classList.add('dragging');
    d.m.x = clamp(p.x + d.dx, this.view.x + EDGE_MARGIN, this.view.x + this.view.width - EDGE_MARGIN);
    d.m.y = clamp(p.y + d.dy, this.view.y + EDGE_MARGIN, this.view.y + this.view.height - EDGE_MARGIN);
    this.position(d.m);
  }

  pointerUp() {
    const d = this.drag;
    this.drag = null;
    if (!d) return;
    d.m.node.classList.remove('dragging');
    if (!d.moved) {
      this.tap(d.m);
      return;
    }
    this.drop(d.m);
    this.changed();
  }

  // ťuknutie vyberie zápalku, dvojité ťuknutie ju otočí o 90°
  tap(m) {
    const now = performance.now();
    if (this.lastTap.id === m.id && now - this.lastTap.time < DOUBLE_TAP_MS) {
      this.lastTap = { id: null, time: 0 };
      this.rotateSelected(90);
    } else {
      this.lastTap = { id: m.id, time: now };
    }
  }

  drop(m) {
    if (this.tray && m.y > this.tray.y) {
      m.inTray = true;
      this.arrangeTray();
      return;
    }
    m.inTray = false;
    m.y = Math.min(m.y, this.area.y + this.area.height - BOTTOM_MARGIN);
    const slot = this.findSlot(m, SNAP_DISTANCE, SNAP_ANGLE);
    if (slot) Object.assign(m, slot);
    this.position(m);
    if (this.tray) this.arrangeTray();
  }

  // najbližšia voľná pozícia s podobným uhlom
  findSlot(m, maxDist, maxAngle) {
    let best = null;
    let bestScore = Infinity;
    this.slots.forEach((s) => {
      const dist = distance(m, s);
      const ang = angleDiff(m.a, s.a);
      if (dist > maxDist || ang > maxAngle) return;
      const taken = this.matches.some((o) => o !== m && !o.inTray && samePlace(o, s));
      const score = dist + ang / 90 + (taken ? 10 : 0);
      if (score < bestScore) {
        bestScore = score;
        best = s;
      }
    });
    if (!best) return null;
    return { ...best, a: keepHeadDirection(m.a, best.a) };
  }

  // poloha i-tej zápalky v odkladacom priestore
  traySlot(i) {
    return { x: this.tray.x + TRAY_SLOT.x + i * TRAY_SLOT.spacing, y: this.tray.y + TRAY_SLOT.y, a: TRAY_SLOT.angle };
  }

  arrangeTray() {
    this.matches.filter((m) => m.inTray).forEach((m, i) => {
      Object.assign(m, this.traySlot(i));
      this.position(m);
    });
  }

  // klávesnica pracuje s vybranou zápalkou; e.code = fyzická klávesa, takže Q/E fungujú
  // aj pri slovenskej, ukrajinskej či ruskej klávesnici
  keyDown(e) {
    const m = this.selected;
    if (this.locked || !m || !this.svg.isConnected || this.svg.closest('[hidden]')) return;
    if (e.target.closest && e.target.closest('input, textarea, select, dialog[open]')) return;
    const direction = KEY_DIRECTIONS[e.key];
    if (direction) {
      e.preventDefault();
      if (this.keyMove(m, direction)) this.changed();
    } else if (e.code === 'KeyQ') {
      this.rotateSelected(-ROTATE_STEP);
    } else if (e.code === 'KeyE') {
      this.rotateSelected(ROTATE_STEP);
    }
  }

  // Presunie zápalku na najbližšiu voľnú polohu v smere šípky (v kuželi ±45°), zápalka
  // sa natočí podľa tej polohy. Pri úlohách "odober" ju šípka dole, keď už pod ňou nie je
  // žiadne miesto, odloží do odkladacieho priestoru. Vráti true, ak sa zápalka pohla.
  keyMove(m, direction) {
    let best = null;
    let bestScore = Infinity;
    this.slots.forEach((s) => {
      const dx = s.x - m.x;
      const dy = s.y - m.y;
      const along = dx * direction.x + dy * direction.y;           // vzdialenosť v smere šípky
      const side = Math.abs(dx * direction.y - dy * direction.x);  // odchýlka do strany
      if (along < KEY_MIN_STEP || side > along) return;
      if (this.matches.some((o) => o !== m && !o.inTray && samePlace(o, s))) return;
      const score = along + KEY_SIDE_WEIGHT * side;
      if (score < bestScore) {
        bestScore = score;
        best = s;
      }
    });

    if (best) {
      Object.assign(m, { x: best.x, y: best.y, a: keepHeadDirection(m.a, best.a), inTray: false });
      this.position(m);
    } else if (this.tray && direction.y > 0 && !m.inTray) {
      m.inTray = true;
    } else {
      return false;
    }
    if (this.tray) this.arrangeTray();
    return true;
  }

  changed() {
    if (this.onChange) this.onChange();
  }

  // ---------- Kontrola riešenia ----------

  // vráti index splneného riešenia alebo -1
  solvedIndex() {
    const placed = this.matches.filter((m) => !m.inTray);
    return this.solutions.findIndex((sol) => {
      if (sol.places.length !== placed.length) return false;
      const used = new Set();
      return sol.places.every((s) => {
        const hit = placed.find((m) => !used.has(m) && samePlace(m, s));
        if (hit) used.add(hit);
        return Boolean(hit);
      });
    });
  }

  // ---------- Zobrazenie riešenia (animácia) ----------

  showSolution(done) {
    this.stopAnimation();
    this.select(null);
    this.locked = true;
    // riešenie, ktoré je najbližšie k aktuálnemu stavu
    const score = (sol) => sol.places.filter((s) => this.matches.some((m) => !m.inTray && samePlace(m, s))).length;
    const sol = this.solutions.reduce((a, b) => (score(b) > score(a) ? b : a));
    const free = sol.places.slice();
    const targets = new Map();
    this.matches.forEach((m) => {
      const i = m.inTray ? -1 : free.findIndex((s) => samePlace(m, s));
      if (i >= 0) targets.set(m, free.splice(i, 1)[0]);
    });
    this.matches.filter((m) => !targets.has(m)).forEach((m) => {
      if (free.length === 0) {
        targets.set(m, null);         // zápalka navyše ide do odkladacieho priestoru
        return;
      }
      free.sort((a, b) => distance(m, a) - distance(m, b));
      targets.set(m, free.shift());
    });

    let trayIndex = 0;
    const plan = this.matches.map((m) => {
      let t = targets.get(m);
      if (t === null) {
        t = this.traySlot(trayIndex);
        trayIndex += 1;
      }
      return { m, from: { x: m.x, y: m.y, a: m.a }, to: { ...t, a: keepHeadDirection(m.a, t.a) }, tray: targets.get(m) === null };
    });

    const duration = SOLUTION_ANIMATION_MS;
    const startTime = performance.now();
    const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - ((-2 * t + 2) ** 2) / 2);
    const frame = (now) => {
      const t = Math.min(1, (now - startTime) / duration);
      const k = ease(t);
      plan.forEach(({ m, from, to }) => {
        m.x = from.x + (to.x - from.x) * k;
        m.y = from.y + (to.y - from.y) * k;
        m.a = from.a + (to.a - from.a) * k;
        this.position(m);
      });
      if (t < 1) {
        this.animation = requestAnimationFrame(frame);
      } else {
        this.animation = null;
        plan.forEach(({ m, tray }) => { m.inTray = tray; });
        if (done) done(sol);
      }
    };
    this.animation = requestAnimationFrame(frame);
  }

  stopAnimation() {
    if (this.animation) cancelAnimationFrame(this.animation);
    this.animation = null;
  }

  // ---------- Údaje pre videozáznam ----------

  snapshot() {
    return {
      view: this.view,
      area: this.area,
      tray: this.tray,
      grid: this.task.grid || null,
      matches: this.matches.map(({ x, y, a }) => ({ x, y, a })),
      // poradie vykreslenia podľa DOM (presúvaná zápalka navrchu)
      order: [...this.layer.children].map((node) => this.matches.findIndex((m) => m.node === node))
    };
  }
}
