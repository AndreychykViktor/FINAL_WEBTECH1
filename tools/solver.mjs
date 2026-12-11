// Hľadanie všetkých riešení (prehľadávanie hrubou silou) – používa generátor úloh.
import { key, makeLayout, glyph, slotOptions, render } from './geometry.mjs';

function* combinations(arr, k, start = 0, acc = []) {
  if (acc.length === k) { yield acc.slice(); return; }
  for (let i = start; i <= arr.length - (k - acc.length); i++) {
    acc.push(arr[i]);
    yield* combinations(arr, k, i + 1, acc);
    acc.pop();
  }
}

const ROMAN = /^M{0,3}(CM|CD|D?C{0,3})(XC|XL|L?X{0,3})(IX|IV|V?I{0,3})$/;
function romanValue(s) {
  if (!s || !ROMAN.test(s)) return null;
  const v = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
  let total = 0;
  for (let i = 0; i < s.length; i++) {
    const cur = v[s[i]];
    const next = v[s[i + 1]] || 0;
    total += cur < next ? -cur : cur;
  }
  return total;
}

// Vyhodnotí text výrazu (napr. "6+4=10" alebo "VI+I=VII"); blank '_' oddeľuje nič
export function isTrue(text, family) {
  // prázdne políčko vnútri čísla nie je dovolené
  if (/[IVX]_+[IVX]/.test(text)) return false;
  const clean = text.replace(/_/g, '');
  const rel = clean.match(/[=<>]/g);
  if (!rel || rel.length !== 1) return false;
  const [left, right] = clean.split(/[=<>]/);
  const evalSide = (side) => {
    if (!side || /^[+-]|[+-]$|[+-]{2}/.test(side)) return null;
    const parts = side.split(/([+-])/);
    let total = 0;
    let sign = 1;
    for (const p of parts) {
      if (p === '+') sign = 1;
      else if (p === '-') sign = -1;
      else {
        let n;
        if (family === 'numeric') {
          if (!/^\d+$/.test(p) || (p.length > 1 && p[0] === '0')) return null;
          n = Number(p);
        } else n = romanValue(p);
        if (n === null) return null;
        total += sign * n;
      }
    }
    return total;
  };
  const l = evalSide(left);
  const r = evalSide(right);
  if (l === null || r === null) return false;
  return rel[0] === '=' ? l === r : rel[0] === '<' ? l < r : l > r;
}

// Všetky riešenia výrazovej úlohy po presune presne `moves` zápaliek
export function solveExpression(text, family, moves) {
  const layout = makeLayout(text, family);
  // všetky možné pozície v každom políčku a rozpoznávanie znakov
  const patterns = layout.slots.map((slot) =>
    slotOptions(slot).map((ch) => ({ ch, keys: glyph(slot, ch, family).map(key).sort().join(';') }))
  );
  const all = new Map();
  layout.slots.forEach((slot, i) =>
    slotOptions(slot).forEach((ch) => glyph(slot, ch, family).forEach((p) => all.set(key(p) + '#' + i, { p, slot: i })))
  );
  const start = render(layout, text, family);
  // pozícia sa viaže na políčko (kvôli zhodným pozíciám, napr. I a zvislá časť '+', tie sa nezhodujú)
  const startEntries = [];
  [...text].forEach((ch, i) => glyph(layout.slots[i], ch, family).forEach((p) => startEntries.push(key(p) + '#' + i)));
  const startSet = new Set(startEntries);
  const free = [...all.keys()].filter((k) => !startSet.has(k));
  const results = [];
  for (const removed of combinations(startEntries, moves)) {
    const kept = startEntries.filter((k) => !removed.includes(k));
    for (const added of combinations(free, moves)) {
      const state = [...kept, ...added];
      const bySlot = layout.slots.map(() => []);
      state.forEach((k) => {
        const [pk, si] = k.split('#');
        bySlot[Number(si)].push(pk);
      });
      let out = '';
      let ok = true;
      for (let i = 0; i < bySlot.length && ok; i++) {
        const sig = bySlot[i].sort().join(';');
        const match = patterns[i].find((p) => p.keys === sig);
        if (!match) ok = false;
        else out += match.ch;
      }
      if (ok && isTrue(out, family)) results.push(out);
    }
  }
  return { layout, start, solutions: [...new Set(results)] };
}

// Logické úlohy na mriežke: presne `target` útvarov veľkosti 1, žiadne väčšie, žiadna voľná zápalka
export function evaluateShapes(lattice, edgeSet) {
  const complete = lattice.shapes.filter((s) => s.sides.every((id) => edgeSet.has(id)));
  const used = new Set(complete.flatMap((s) => s.sides));
  const loose = [...edgeSet].some((id) => !used.has(id));
  return { count: complete.length, allUnit: complete.every((s) => s.size === 1), loose };
}

export function solveLattice(lattice, startIds, { moves = 0, remove = 0, target }) {
  const startSet = new Set(startIds);
  const free = lattice.edges.map((e) => e.id).filter((id) => !startSet.has(id));
  const results = [];
  const check = (ids) => {
    const r = evaluateShapes(lattice, new Set(ids));
    if (r.count === target && r.allUnit && !r.loose) results.push(ids.slice().sort());
  };
  for (const removed of combinations(startIds, moves + remove)) {
    const kept = startIds.filter((id) => !removed.includes(id));
    if (moves === 0) check(kept);
    else for (const added of combinations(free, moves)) check([...kept, ...added]);
  }
  return results;
}
