// Hracia plocha: vykreslenie zápaliek v SVG, drag & drop (myš aj dotyk cez Pointer Events),
// otáčanie, prichytávanie k pozíciám a kontrola riešenia.

const SVG_NS = 'http://www.w3.org/2000/svg';
const ROTATE_STEP = 30;          // krok otočenia v stupňoch
const SNAP_DISTANCE = 0.45;      // do akej vzdialenosti sa zápalka prichytí k pozícii
const SNAP_ANGLE = 20;           // povolený rozdiel uhla pri prichytení
const DRAG_THRESHOLD = 0.08;     // menší pohyb = ťuknutie, nie ťahanie
const DOUBLE_TAP_MS = 350;
const TRAY_HEIGHT = 2.2;
const POS_TOLERANCE = 0.12;      // tolerancia pri kontrole riešenia
const ANGLE_TOLERANCE = 5;

// Rozdiel uhlov zápaliek – zápalka otočená o 180° leží na rovnakom mieste
function angleDiff(a, b) {
  const d = Math.abs((((a - b) % 180) + 180) % 180);
  return Math.min(d, 180 - d);
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function samePlace(match, [x, y, a]) {
  return distance(match, { x, y }) < POS_TOLERANCE && angleDiff(match.a, a) < ANGLE_TOLERANCE;
}

function el(name, attrs = {}) {
  const node = document.createElementNS(SVG_NS, name);
  Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, v));
  return node;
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
  }

  // ---------- Načítanie úlohy ----------

  load(task) {
    this.task = task;
    const b = task.board;
    this.area = { x: b.x, y: b.y, width: b.width, height: b.height };
    this.tray = task.mode === 'remove'
      ? { x: b.x, y: b.y + b.height + 0.2, width: b.width, height: TRAY_HEIGHT }
      : null;
    this.view = {
      x: b.x,
      y: b.y,
      width: b.width,
      height: b.height + (this.tray ? TRAY_HEIGHT + 0.2 : 0)
    };
    // pozície, ku ktorým sa zápalka prichytáva = všetky pozície zo zadania a z riešení
    const seen = new Set();
    this.slots = [task.matches, ...task.solutions.map((s) => s.matches)].flat().filter(([x, y, a]) => {
      const k = `${x},${y},${a}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
    this.reset();
  }

  reset() {
    this.stopAnimation();
    this.locked = false;
    this.matches = this.task.matches.map(([x, y, a], i) => ({ id: i, x, y, a, inTray: false }));
    this.select(null);
    this.build();
  }

  // ---------- Vykreslenie ----------

  build() {
    const { x, y, width, height } = this.view;
    this.svg.replaceChildren();
    this.svg.setAttribute('viewBox', `${x} ${y} ${width} ${height}`);

    const defs = el('defs');
    const wood = el('linearGradient', { id: 'wood', x1: '0', y1: '0', x2: '0', y2: '1' });
    wood.append(el('stop', { offset: '0', 'stop-color': '#f7dca4' }), el('stop', { offset: '1', 'stop-color': '#d9a95c' }));
    const head = el('radialGradient', { id: 'head', cx: '0.35', cy: '0.35', r: '0.7' });
    head.append(el('stop', { offset: '0', 'stop-color': '#ff7a5c' }), el('stop', { offset: '1', 'stop-color': '#a3201a' }));
    defs.append(wood, head);
    this.svg.append(defs);

    this.svg.append(el('rect', { class: 'board-bg', x, y, width: this.area.width, height: this.area.height, rx: 0.25 }));
    if (this.task.grid) this.svg.append(this.buildGrid(this.task.grid));
    if (this.tray) {
      const t = this.tray;
      this.svg.append(el('rect', { class: 'tray', x: t.x, y: t.y, width: t.width, height: t.height, rx: 0.25 }));
      const label = el('text', { class: 'tray-label', x: t.x + 0.3, y: t.y + 0.45 });
      label.textContent = 'Odkladací priestor – sem ťahaj odobraté zápalky';
      this.svg.append(label);
    }

    this.layer = el('g', { class: 'matches' });
    this.svg.append(this.layer);
    this.matches.forEach((m) => this.layer.append(this.createMatch(m)));
  }

  buildGrid({ type, cols, rows }) {
    const g = el('g', { class: 'grid' });
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i <= cols; i++) {
        const cx = type === 'triangle' ? i + j / 2 : i;
        const cy = type === 'triangle' ? (j * Math.sqrt(3)) / 2 : j;
        g.append(el('circle', { cx, cy, r: 0.05 }));
      }
    }
    return g;
  }

  createMatch(m) {
    const g = el('g', { class: 'match', tabindex: '0', role: 'button', 'aria-label': `Zápalka ${m.id + 1}` });
    g.append(
      el('rect', { class: 'match-hit', x: -0.5, y: -0.17, width: 1, height: 0.34 }),
      el('rect', { class: 'match-stick', x: -0.47, y: -0.045, width: 0.86, height: 0.09, rx: 0.03 }),
      el('ellipse', { class: 'match-head', cx: 0.39, cy: 0, rx: 0.09, ry: 0.072 })
    );
    m.node = g;
    this.position(m);
    g.addEventListener('pointerdown', (e) => this.pointerDown(e, m));
    g.addEventListener('keydown', (e) => this.keyDown(e, m));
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
    const slot = this.findSlot(m, 0.3, 1);
    if (slot) [m.x, m.y] = slot;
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
    d.m.x = this.clamp(p.x + d.dx, this.view.x + 0.2, this.view.x + this.view.width - 0.2);
    d.m.y = this.clamp(p.y + d.dy, this.view.y + 0.2, this.view.y + this.view.height - 0.2);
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
    m.y = Math.min(m.y, this.area.y + this.area.height - 0.3);
    const slot = this.findSlot(m, SNAP_DISTANCE, SNAP_ANGLE);
    if (slot) [m.x, m.y, m.a] = slot;
    this.position(m);
    if (this.tray) this.arrangeTray();
  }

  // najbližšia voľná pozícia s podobným uhlom
  findSlot(m, maxDist, maxAngle) {
    let best = null;
    let bestScore = Infinity;
    this.slots.forEach((s) => {
      const dist = distance(m, { x: s[0], y: s[1] });
      const ang = angleDiff(m.a, s[2]);
      if (dist > maxDist || ang > maxAngle) return;
      const taken = this.matches.some((o) => o !== m && !o.inTray && samePlace(o, s));
      const score = dist + ang / 90 + (taken ? 10 : 0);
      if (score < bestScore) {
        bestScore = score;
        best = s;
      }
    });
    if (!best) return null;
    // zachová smer hlavičky (uhol mod 180 je rovnaký)
    const turn = Math.round((m.a - best[2]) / 180) * 180;
    return [best[0], best[1], best[2] + turn];
  }

  arrangeTray() {
    this.matches.filter((m) => m.inTray).forEach((m, i) => {
      m.x = this.tray.x + 0.6 + i * 0.4;
      m.y = this.tray.y + 1.35;
      m.a = 90;
      this.position(m);
    });
  }

  keyDown(e, m) {
    if (this.locked) return;
    const moves = { ArrowLeft: [-0.25, 0], ArrowRight: [0.25, 0], ArrowUp: [0, -0.25], ArrowDown: [0, 0.25] };
    if (moves[e.key]) {
      e.preventDefault();
      m.x += moves[e.key][0];
      m.y += moves[e.key][1];
      this.drop(m);
      this.changed();
    } else if (e.key === 'q' || e.key === 'Q') {
      this.rotateSelected(-ROTATE_STEP);
    } else if (e.key === 'e' || e.key === 'E') {
      this.rotateSelected(ROTATE_STEP);
    }
  }

  clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  changed() {
    if (this.onChange) this.onChange();
  }

  // ---------- Kontrola riešenia ----------

  // vráti index splneného riešenia alebo -1
  solvedIndex() {
    const placed = this.matches.filter((m) => !m.inTray);
    return this.task.solutions.findIndex((sol) => {
      if (sol.matches.length !== placed.length) return false;
      const used = new Set();
      return sol.matches.every((s) => {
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
    const score = (sol) => sol.matches.filter((s) => this.matches.some((m) => !m.inTray && samePlace(m, s))).length;
    const sol = this.task.solutions.reduce((a, b) => (score(b) > score(a) ? b : a));
    const free = sol.matches.slice();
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
      free.sort((a, b) => distance(m, { x: a[0], y: a[1] }) - distance(m, { x: b[0], y: b[1] }));
      targets.set(m, free.shift());
    });

    let trayIndex = 0;
    const plan = this.matches.map((m) => {
      let t = targets.get(m);
      if (t === null) {
        t = [this.tray.x + 0.6 + trayIndex * 0.4, this.tray.y + 1.35, 90];
        trayIndex += 1;
      }
      const turn = Math.round((m.a - t[2]) / 180) * 180;
      return { m, from: { x: m.x, y: m.y, a: m.a }, to: { x: t[0], y: t[1], a: t[2] + turn }, tray: targets.get(m) === null };
    });

    const duration = 1100;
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
