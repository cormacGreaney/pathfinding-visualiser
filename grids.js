// 5x7 letters, one number per row, bits are columns
const LETTERS = {
  A:[14,17,17,31,17,17,17], B:[30,17,17,30,17,17,30], C:[14,17,16,16,16,17,14], D:[30,17,17,17,17,17,30],
  E:[31,16,16,30,16,16,31], F:[31,16,16,30,16,16,16], G:[14,17,16,23,17,17,14], H:[17,17,17,31,17,17,17],
  I:[31,4,4,4,4,4,31], J:[7,2,2,2,2,18,12], K:[17,18,20,24,20,18,17], L:[16,16,16,16,16,16,31],
  M:[17,27,21,21,17,17,17], N:[17,25,21,21,19,17,17], O:[14,17,17,17,17,17,14], P:[30,17,17,30,16,16,16],
  Q:[14,17,17,17,21,18,13], R:[30,17,17,30,20,18,17], S:[15,16,16,14,1,1,30], T:[31,4,4,4,4,4,4],
  U:[17,17,17,17,17,17,14], V:[17,17,17,17,17,10,4], W:[17,17,17,21,21,27,17], X:[17,17,10,4,10,17,17],
  Y:[17,17,10,4,4,4,4], Z:[31,1,2,4,8,16,31]
};

function emptyGrid(narrow) {
  const cols = narrow ? 23 : 41, rows = narrow ? 23 : 19, mid = Math.floor(rows / 2) | 1;
  return { cols, rows, cells: new Uint8Array(cols * rows), start: mid * cols + 1, end: mid * cols + cols - 2 };
}

const cleanName = text => text.normalize('NFD').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 6);

function nameGrid(text, narrow) {
  const g = emptyGrid(narrow), name = cleanName(text);
  const lines = narrow && name.length > 3 ? [name.slice(0, 3), name.slice(3)] : [name];
  if (lines.length > 1) { g.start = 6 * g.cols + 1; g.end = 17 * g.cols - 2; }
  const height = lines.length * 7 + (lines.length - 1) * 2, top = (g.rows - height) >> 1;
  const put = (r, c, v) => { const i = r * g.cols + c; if (i !== g.start && i !== g.end) g.cells[i] = v; };
  for (let c = Math.round(g.cols * .3); c < g.cols * .72; c++) {
    for (let d = 1; d <= 3; d++) put(top - d, c, MUD);
    for (let d = 0; d < 2; d++) put(top + height + d, c + 3 < g.cols ? c + 3 : c, MUD);
  }
  if (lines.length > 1) for (let c = 6; c < 17; c++) { put(top + 7, c, MUD); put(top + 8, c, MUD); }
  lines.forEach((line, n) => {
    const left = (g.cols - (line.length * 6 - 1)) >> 1;
    [...line].forEach((ch, k) => LETTERS[ch].forEach((bits, r) => {
      for (let c = 0; c < 5; c++) if (bits >> (4 - c) & 1) put(top + n * 9 + r, left + k * 6 + c, WALL);
    }));
  });
  return g;
}

function mazeGrid(narrow, random = Math.random) {
  const g = emptyGrid(narrow), { cols, rows, cells } = g;
  cells.fill(WALL);
  const stack = [cols + 1];
  cells[cols + 1] = OPEN;
  while (stack.length) {
    const i = stack[stack.length - 1], c = i % cols, r = Math.floor(i / cols);
    const ways = [[0, -1], [1, 0], [0, 1], [-1, 0]].filter(([x, y]) => {
      const nc = c + 2 * x, nr = r + 2 * y;
      return nc > 0 && nr > 0 && nc < cols - 1 && nr < rows - 1 && cells[nr * cols + nc] === WALL;
    });
    if (!ways.length) { stack.pop(); continue; }
    const [x, y] = ways[Math.floor(random() * ways.length)];
    cells[i + x + y * cols] = OPEN;
    cells[i + 2 * (x + y * cols)] = OPEN;
    stack.push(i + 2 * (x + y * cols));
  }
  for (let r = 1; r < rows - 1; r++) for (let c = 1; c < cols - 1; c++) {
    const i = r * cols + c;
    if (cells[i] === WALL && (r + c) % 2 && random() < .16) cells[i] = OPEN;
    else if (cells[i] === OPEN && random() < .1) cells[i] = MUD;
  }
  cells[g.start] = cells[g.end] = OPEN;
  return g;
}

if (typeof module !== 'undefined') module.exports = { emptyGrid, nameGrid, mazeGrid, cleanName, LETTERS };
