// Spoločné tvary: zápalka a body mriežky. Používa ich hracia plocha (SVG),
// náhľad kategórie (SVG) aj videozáznam (canvas), aby všade vyzerali rovnako.
// Jednotka dĺžky = dĺžka zápalky, stred zápalky je v bode (0, 0), hlavička vpravo.

export const SVG_NS = 'http://www.w3.org/2000/svg';

export const STICK = { x: -0.47, y: -0.045, width: 0.86, height: 0.09, rx: 0.03 };
export const HEAD = { cx: 0.39, cy: 0, rx: 0.09, ry: 0.072 };
export const GRID_DOT_RADIUS = 0.05;
export const BOARD_RADIUS = 0.25;      // zaoblenie rohov hracej plochy a odkladacieho priestoru

// Poloha zápalky = { x, y, a }: stred zápalky a uhol v stupňoch.
// V JSON-e je kvôli stručnosti zapísaná ako trojica [x, y, a]. Prevedie sa raz pri načítaní
// a v ďalšom kóde sa pracuje už len s objektmi (žiadne s[0], s[1], s[2]).
export function toPlace([x, y, a]) {
  return { x, y, a };
}

// SVG element s atribútmi
export function svgEl(name, attrs = {}) {
  const node = document.createElementNS(SVG_NS, name);
  Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, v));
  return node;
}

// telo a hlavička zápalky (bez polohy), triedy podľa miesta použitia
export function matchShape(stickClass, headClass) {
  return [svgEl('rect', { ...STICK, class: stickClass }), svgEl('ellipse', { ...HEAD, class: headClass })];
}

// body mriežky logických úloh: štvorcová alebo trojuholníková (riadky posunuté o polovicu)
export function gridPoints({ type, cols, rows }) {
  const points = [];
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= cols; i++) {
      points.push(type === 'triangle'
        ? { x: i + j / 2, y: (j * Math.sqrt(3)) / 2 }
        : { x: i, y: j });
    }
  }
  return points;
}
