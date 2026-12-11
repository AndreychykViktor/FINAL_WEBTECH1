// Spoločná geometria glyfov (číslice, rímske číslice, operátory) a mriežok.
// Zápalka = [x, y, uhol]; dĺžka zápalky je 1 jednotka, uhol v stupňoch (0 = vodorovne).

export const SQRT3_2 = Math.sqrt(3) / 2;

export function norm(angle) {
  return ((Math.round(angle) % 180) + 180) % 180;
}

export function key([x, y, a]) {
  return `${x.toFixed(3)},${y.toFixed(3)},${norm(a)}`;
}

export function round3(v) {
  return Math.round(v * 1000) / 1000;
}

export function placement(x, y, a) {
  return [round3(x), round3(y), norm(a)];
}

// Sedemsegmentová číslica: ľavý horný roh (x0, y0), šírka 1, výška 2
const SEGMENTS = {
  a: (x, y) => placement(x + 0.5, y, 0),
  b: (x, y) => placement(x + 1, y + 0.5, 90),
  c: (x, y) => placement(x + 1, y + 1.5, 90),
  d: (x, y) => placement(x + 0.5, y + 2, 0),
  e: (x, y) => placement(x, y + 1.5, 90),
  f: (x, y) => placement(x, y + 0.5, 90),
  g: (x, y) => placement(x + 0.5, y + 1, 0)
};

const DIGITS = {
  0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc',
  5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg'
};

// Operátory okolo stredu (cx, cy)
function opGlyph(ch, cx, cy) {
  switch (ch) {
    case '+': return [placement(cx, cy, 0), placement(cx, cy, 90)];
    case '-': return [placement(cx, cy, 0)];
    case '=': return [placement(cx, cy - 0.25, 0), placement(cx, cy + 0.25, 0)];
    case '<': return [placement(cx, cy - 0.25, 150), placement(cx, cy + 0.25, 30)];
    case '>': return [placement(cx, cy - 0.25, 30), placement(cx, cy + 0.25, 150)];
    default: return [];
  }
}

// Rímske znaky výšky 1 so stredom (cx, cy)
function romanGlyph(ch, cx, cy) {
  switch (ch) {
    case 'I': return [placement(cx, cy, 90)];
    case 'V': return [placement(cx - 0.25, cy, 60), placement(cx + 0.25, cy, 120)];
    case 'X': return [placement(cx, cy, 60), placement(cx, cy, 120)];
    default: return [];
  }
}

// Typy políčok: D = číslica, O = operátor, L = úzke rímske (I/prázdne), W = široké rímske (V/X/prázdne)
const SLOT_TYPES = {
  D: { width: 1, options: Object.keys(DIGITS) },
  O: { width: 1, options: ['+', '-', '=', '<', '>'] },
  L: { width: 0.4, options: ['I', '_'] },
  W: { width: 1, options: ['V', 'X', '_'] }
};

export function slotType(ch, family) {
  if ('+-=<>'.includes(ch)) return 'O';
  if (family === 'numeric') return 'D';
  return ch === 'V' || ch === 'X' || ch === '.' ? 'W' : 'L';
}

// Vytvorí rozloženie políčok pre výraz, napr. "6+4=4" alebo "IV_>_V"
export function makeLayout(text, family) {
  const slots = [];
  let x = 0;
  const gap = family === 'numeric' ? 0.6 : 0.25;
  const opGap = family === 'numeric' ? 0.6 : 0.45;
  [...text].forEach((ch, i) => {
    const type = slotType(ch, family);
    const prevType = i > 0 ? slots[i - 1].type : null;
    if (i > 0) x += (type === 'O' || prevType === 'O') ? opGap : gap;
    slots.push({ type, x, width: SLOT_TYPES[type].width });
    x += SLOT_TYPES[type].width;
  });
  return { slots, width: x, height: family === 'numeric' ? 2 : 1 };
}

export function glyph(slot, ch, family) {
  const cy = family === 'numeric' ? 1 : 0.5;
  const cx = slot.x + slot.width / 2;
  if (slot.type === 'D') return [...DIGITS[ch]].map((s) => SEGMENTS[s](slot.x, 0));
  if (slot.type === 'O') return opGlyph(ch, cx, cy);
  return romanGlyph(ch === '.' ? '_' : ch, cx, cy);
}

export function slotOptions(slot) {
  return SLOT_TYPES[slot.type].options;
}

export function render(layout, text, family) {
  return [...text].flatMap((ch, i) => glyph(layout.slots[i], ch, family));
}

// ---------- Mriežky pre logické úlohy ----------

// Štvorcová mriežka cols x rows buniek; hrana = dvojica bodov
export function squareLattice(cols, rows) {
  const edges = [];
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i < cols; i++) edges.push({ p: [i, j], q: [i + 1, j] });
  }
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i <= cols; i++) edges.push({ p: [i, j], q: [i, j + 1] });
  }
  const toXY = ([i, j]) => [i, j];
  return finishLattice(edges, toXY, squaresOf(cols, rows));
}

function squaresOf(cols, rows) {
  const shapes = [];
  for (let s = 1; s <= Math.min(cols, rows); s++) {
    for (let j = 0; j + s <= rows; j++) {
      for (let i = 0; i + s <= cols; i++) {
        const sides = [];
        for (let k = 0; k < s; k++) {
          sides.push(`${i + k},${j}|${i + k + 1},${j}`);
          sides.push(`${i + k},${j + s}|${i + k + 1},${j + s}`);
          sides.push(`${i},${j + k}|${i},${j + k + 1}`);
          sides.push(`${i + s},${j + k}|${i + s},${j + k + 1}`);
        }
        shapes.push({ size: s, sides });
      }
    }
  }
  return shapes;
}

// Trojuholníková mriežka (rovnobežník cols x rows); x = i + j/2, y = j * √3/2
export function triangleLattice(cols, rows) {
  const edges = [];
  const inside = (i, j) => i >= 0 && j >= 0 && i <= cols && j <= rows;
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= cols; i++) {
      [[1, 0], [0, 1], [-1, 1]].forEach(([di, dj]) => {
        if (inside(i + di, j + dj)) edges.push({ p: [i, j], q: [i + di, j + dj] });
      });
    }
  }
  const toXY = ([i, j]) => [i + j / 2, j * SQRT3_2];
  const shapes = [];
  const side = (a, b, s) => {
    const res = [];
    const di = (b[0] - a[0]) / s;
    const dj = (b[1] - a[1]) / s;
    for (let k = 0; k < s; k++) {
      res.push(edgeId([a[0] + di * k, a[1] + dj * k], [a[0] + di * (k + 1), a[1] + dj * (k + 1)]));
    }
    return res;
  };
  for (let s = 1; s <= Math.min(cols, rows); s++) {
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i <= cols; i++) {
        const tri1 = [[i, j], [i + s, j], [i, j + s]];
        const tri2 = [[i + s, j], [i, j + s], [i + s, j + s]];
        [tri1, tri2].forEach((t) => {
          if (t.every(([a, b]) => inside(a, b))) {
            shapes.push({ size: s, sides: [...side(t[0], t[1], s), ...side(t[1], t[2], s), ...side(t[0], t[2], s)] });
          }
        });
      }
    }
  }
  return finishLattice(edges, toXY, shapes);
}

function edgeId(p, q) {
  const [a, b] = [p, q].sort((u, v) => u[0] - v[0] || u[1] - v[1]);
  return `${a[0]},${a[1]}|${b[0]},${b[1]}`;
}

function finishLattice(edges, toXY, shapes) {
  const list = edges.map(({ p, q }) => {
    const [x1, y1] = toXY(p);
    const [x2, y2] = toXY(q);
    const angle = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
    return { id: edgeId(p, q), placement: placement((x1 + x2) / 2, (y1 + y2) / 2, angle) };
  });
  const sh = shapes.map((s) => ({ size: s.size, sides: s.sides.map((id) => (id.includes('|') ? normalizeId(id) : id)) }));
  return { edges: list, shapes: sh };
}

function normalizeId(id) {
  const [p, q] = id.split('|').map((t) => t.split(',').map(Number));
  return edgeId(p, q);
}
