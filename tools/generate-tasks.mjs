// Generátor súboru data/tasks.json.
// Riešenia sa nepíšu ručne – vyhľadajú sa hrubou silou (tools/solver.mjs),
// takže v JSON-e sú VŠETKY riešenia danej úlohy. Spustenie: node tools/generate-tasks.mjs
import { writeFileSync } from 'node:fs';
import { render, squareLattice, triangleLattice, round3 } from './geometry.mjs';
import { solveExpression, solveLattice } from './solver.mjs';

const categories = [
  {
    id: 'numeric',
    name: 'Numerické rovnice a nerovnice',
    description: 'Rovnice a nerovnice s arabskými číslicami zloženými zo zápaliek.'
  },
  {
    id: 'roman',
    name: 'Rímske číslice',
    description: 'Rovnice a nerovnice zapísané rímskymi číslicami I, V a X.'
  },
  {
    id: 'logic',
    name: 'Logické úlohy',
    description: 'Štvorce a trojuholníky – presúvaj alebo odober zápalky.'
  }
];

const expressionTasks = [
  { id: 'num-01', category: 'numeric', text: '6+4=4', moves: 1,
    hint: 'Úloha má viac riešení. Skús zmeniť prvú číslicu alebo znamienko plus.' },
  { id: 'num-02', category: 'numeric', text: '5+7=2', moves: 1,
    hint: 'Zo znamienka plus sa dá spraviť mínus. Kam sa hodí uvoľnená zvislá zápalka?' },
  { id: 'num-03', category: 'numeric', text: '4-1=5', moves: 1,
    hint: 'Ľavá strana je v poriadku – oprav výsledok.' },
  { id: 'num-04', category: 'numeric', text: '9<6', moves: 1,
    hint: 'Znak nerovnosti nemusíš meniť. Pozri sa, čo sa dá spraviť z číslic 9 a 6.' },
  { id: 'num-05', category: 'numeric', text: '1+7=0', moves: 1,
    hint: 'Jednotke chýba vodorovná zápalka navrchu. Odkiaľ ju môžeš vziať?' },
  { id: 'num-06', category: 'numeric', text: '9-5=7', moves: 2,
    hint: 'Presúvaš dve zápalky. Jedno z riešení zmení rovnicu na nerovnicu.' },
  { id: 'rom-01', category: 'roman', text: 'VI_-I=VII', moves: 1,
    hint: 'Jedno I stačí presunúť z výsledku na ľavú stranu.' },
  { id: 'rom-02', category: 'roman', text: 'VI-I=VIII', moves: 1,
    hint: 'Mínus sa dá zmeniť na plus – zvislú zápalku nájdeš vo výsledku. Polož ju krížom cez vodorovnú.' },
  { id: 'rom-03', category: 'roman', text: 'IV_>_V', moves: 1,
    hint: 'Záleží na poradí: IV = 4, ale VI = 6. Úloha má dve riešenia.' },
  { id: 'rom-04', category: 'roman', text: 'X+I=IX_', moves: 1,
    hint: 'Výsledok má správne znaky, ale v zlom poradí.' },
  { id: 'rom-05', category: 'roman', text: '_V+I=IV', moves: 1,
    hint: 'Ak presunieš I z výsledku pred prvé V, ľavá strana sa zmení na 4.' },
  { id: 'rom-06', category: 'roman', text: 'V-III=VII', moves: 1,
    hint: 'Jedno I z čísla III sa hodí ako zvislá časť znamienka.' }
];

function assignmentText(t) {
  const n = t.moves;
  const word = n === 1 ? '1 zápalku' : `${n} zápalky`;
  return `Presuň ${word} tak, aby ${t.text.includes('=') ? 'rovnosť' : 'nerovnosť'} platila.`;
}

function pretty(text) {
  return text.replace(/_/g, '').replace(/-/g, '−');
}

// Hranice hracej plochy z pozícií zápaliek (zápalka má dĺžku 1)
function bounds(placements, pad = 0.8) {
  const xs = placements.map((p) => p[0]);
  const ys = placements.map((p) => p[1]);
  const minX = Math.min(...xs) - 0.5 - pad;
  const minY = Math.min(...ys) - 0.5 - pad;
  return {
    x: round3(minX),
    y: round3(minY),
    width: round3(Math.max(...xs) + 0.5 + pad - minX),
    height: round3(Math.max(...ys) + 0.5 + pad - minY)
  };
}

const tasks = [];

expressionTasks.forEach((t) => {
  const family = t.category === 'numeric' ? 'numeric' : 'roman';
  const { layout, start, solutions } = solveExpression(t.text, family, t.moves);
  if (solutions.length === 0) throw new Error(`Úloha ${t.id} nemá riešenie`);
  const solved = solutions.map((s) => ({ label: pretty(s), matches: render(layout, s, family) }));
  tasks.push({
    id: t.id,
    category: t.category,
    title: pretty(t.text),
    assignment: assignmentText(t),
    mode: 'move',
    moves: t.moves,
    board: bounds([...start, ...solved.flatMap((s) => s.matches)]),
    matches: start,
    solutions: solved,
    hint: t.hint
  });
});

// ---------- Logické úlohy ----------
const sq = squareLattice(5, 4);
const tri = triangleLattice(5, 3);
const sqEdge = (i, j, dir) => (dir === 'h' ? `${i},${j}|${i + 1},${j}` : `${i},${j}|${i},${j + 1}`);
const squares = (cells) => [...new Set(cells.flatMap(([i, j]) => [
  sqEdge(i, j, 'h'), sqEdge(i, j + 1, 'h'), sqEdge(i, j, 'v'), sqEdge(i + 1, j, 'v')
]))];
const triEdge = (i, j, di, dj) => {
  const [p, q] = [[i, j], [i + di, j + dj]].sort((u, v) => u[0] - v[0] || u[1] - v[1]);
  return `${p[0]},${p[1]}|${q[0]},${q[1]}`;
};
const triangles = (list) => [...new Set(list.flatMap(([kind, i, j]) => (kind === 'u'
  ? [triEdge(i, j, 1, 0), triEdge(i + 1, j, -1, 1), triEdge(i, j, 0, 1)]
  : [triEdge(i + 1, j, -1, 1), triEdge(i, j + 1, 1, 0), triEdge(i + 1, j, 0, 1)])))];

const logicTasks = [
  { id: 'log-01', title: 'Tri štvorce', lattice: sq, grid: { type: 'square', cols: 5, rows: 4 },
    edges: squares([[1, 1], [2, 1], [1, 2], [2, 2]]), moves: 3, target: 3, shape: 'štvorce',
    assignment: 'Presuň 3 zápalky tak, aby vznikli presne 3 rovnaké štvorce. Žiadna zápalka nesmie zostať navyše.',
    hint: '12 zápaliek = 3 × 4. Štvorce teda nebudú mať žiadnu spoločnú stranu.' },
  { id: 'log-02', title: 'Dva štvorce', lattice: sq, grid: { type: 'square', cols: 5, rows: 4 },
    edges: squares([[1, 1], [2, 1], [1, 2], [2, 2]]), remove: 4, target: 2, shape: 'štvorce',
    assignment: 'Odober 4 zápalky (odlož ich do odkladacieho priestoru) tak, aby zostali presne 2 rovnaké štvorce.',
    hint: 'Zostane 8 zápaliek, teda dva samostatné štvorce, ktoré sa dotýkajú iba rohom.' },
  { id: 'log-03', title: 'Štyri štvorce', lattice: sq, grid: { type: 'square', cols: 5, rows: 4 },
    edges: squares([[1, 1], [2, 1], [3, 1], [1, 2], [2, 2], [3, 2]]), remove: 3, target: 4, shape: 'štvorce',
    assignment: 'Odober 3 zápalky tak, aby zostali presne 4 rovnaké štvorce. Žiadna zápalka nesmie zostať navyše.',
    hint: 'Zo šiestich malých štvorcov musia zmiznúť dva a nesmie zostať ani väčší štvorec 2 × 2. Hľadaj zápalky, ktoré narušia viac štvorcov naraz.' },
  { id: 'log-04', title: 'Kríž', lattice: sq, grid: { type: 'square', cols: 5, rows: 4 },
    edges: squares([[2, 0], [1, 1], [2, 1], [3, 1], [2, 2]]), remove: 4, target: 3, shape: 'štvorce',
    assignment: 'Odober 4 zápalky z kríža tak, aby zostali presne 3 rovnaké štvorce.',
    hint: 'Odober celé jedno rameno kríža aj so zápalkou, ktorú zdieľa so stredným štvorcom.' },
  { id: 'log-05', title: 'Tri trojuholníky', lattice: tri, grid: { type: 'triangle', cols: 5, rows: 3 },
    edges: triangles([['u', 1, 1], ['d', 1, 1], ['u', 2, 1], ['d', 2, 1]]), moves: 2, target: 3, shape: 'trojuholníky',
    assignment: 'Presuň 2 zápalky tak, aby vznikli presne 3 rovnaké trojuholníky. Žiadna zápalka nesmie zostať navyše.',
    hint: '9 zápaliek = 3 × 3. Trojuholníky budú samostatné, bez spoločnej strany.' },
  { id: 'log-06', title: 'Veľký trojuholník', lattice: tri, grid: { type: 'triangle', cols: 5, rows: 3 },
    edges: triangles([['u', 1, 0], ['u', 2, 0], ['u', 1, 1], ['d', 1, 0]]), remove: 3, target: 2, shape: 'trojuholníky',
    assignment: 'Odober 3 zápalky tak, aby zostali presne 2 rovnaké malé trojuholníky (a žiadny veľký).',
    hint: 'Ostanú dva malé trojuholníky, ktoré sa dotýkajú iba vrcholom.' }
];

logicTasks.forEach((t) => {
  const byId = new Map(t.lattice.edges.map((e) => [e.id, e.placement]));
  const sols = solveLattice(t.lattice, t.edges, { moves: t.moves || 0, remove: t.remove || 0, target: t.target });
  if (sols.length === 0) throw new Error(`Úloha ${t.id} nemá riešenie`);
  const all = t.lattice.edges.map((e) => e.placement);
  tasks.push({
    id: t.id,
    category: 'logic',
    title: t.title,
    assignment: t.assignment,
    mode: t.remove ? 'remove' : 'move',
    moves: t.moves || t.remove,
    board: bounds(all, 0.4),
    grid: t.grid,
    matches: t.edges.map((id) => byId.get(id)),
    solutions: sols.map((ids, i) => ({ label: `${t.target} ${t.shape} – riešenie ${i + 1}`, matches: ids.map((id) => byId.get(id)) })),
    hint: t.hint
  });
});

const data = {
  game: 'Škrt! – zápalkové hlavolamy',
  version: 1,
  format: {
    match: '[x, y, uhol] – stred zápalky v jednotkách dĺžky zápalky, uhol v stupňoch (0 = vodorovne, 90 = zvislo)',
    mode: 'move = zápalky sa presúvajú, remove = zápalky sa odkladajú mimo hraciu plochu',
    solutions: 'zoznam všetkých správnych konečných rozložení zápaliek'
  },
  categories,
  tasks
};

// polia čísel (zápalky) ostanú na jednom riadku, aby bol súbor čitateľný
const json = JSON.stringify(data, null, 2).replace(/\[\s+(-?[\d.]+),\s+(-?[\d.]+),\s+(-?[\d.]+)\s+\]/g, '[$1, $2, $3]');
writeFileSync(new URL('../data/tasks.json', import.meta.url), json + '\n');
tasks.forEach((t) => console.log(t.id, t.title, '->', t.solutions.length, 'riešení', t.category !== 'logic' ? t.solutions.map((s) => s.label).join(' | ') : ''));
