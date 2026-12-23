// 1 to enter an open cell, MUD_COST to enter mud
const OPEN = 0, WALL = 1, MUD = 2, MUD_COST = 5;

const costOf = cell => (cell === MUD ? MUD_COST : 1);

function neighbours(g, i) {
  const c = i % g.cols, out = [];
  if (i >= g.cols) out.push(i - g.cols);
  if (c < g.cols - 1) out.push(i + 1);
  if (i < g.cols * (g.rows - 1)) out.push(i + g.cols);
  if (c > 0) out.push(i - 1);
  return out.filter(n => g.cells[n] !== WALL);
}

// Binary heap of [priority, tieBreak, cell]
class Heap {
  constructor() { this.a = []; }
  get size() { return this.a.length; }
  less(i, j) {
    const x = this.a[i], y = this.a[j];
    return x[0] - y[0] < 0 || (x[0] === y[0] && x[1] < y[1]);
  }
  swap(i, j) { [this.a[i], this.a[j]] = [this.a[j], this.a[i]]; }
  push(item) {
    let i = this.a.push(item) - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (!this.less(i, p)) break;
      this.swap(i, p);
      i = p;
    }
  }
  pop() {
    const top = this.a[0], last = this.a.pop();
    if (this.a.length) {
      this.a[0] = last;
      for (let i = 0; ;) {
        let m = i;
        const l = 2 * i + 1, r = l + 1;
        if (l < this.a.length && this.less(l, m)) m = l;
        if (r < this.a.length && this.less(r, m)) m = r;
        if (m === i) break;
        this.swap(i, m);
        i = m;
      }
    }
    return top;
  }
}

function result(g, order, from, found) {
  const path = [];
  if (found) {
    for (let i = g.end; i !== -1; i = from[i]) path.push(i);
    path.reverse();
  }
  const cost = path.slice(1).reduce((sum, i) => sum + costOf(g.cells[i]), 0);
  return { order, path, found, steps: Math.max(0, path.length - 1), cost };
}

function bfs(g) {
  const from = new Int32Array(g.cells.length).fill(-2), queue = [g.start], order = [];
  from[g.start] = -1;
  for (let head = 0; head < queue.length; head++) {
    const i = queue[head];
    order.push(i);
    if (i === g.end) return result(g, order, from, true);
    for (const n of neighbours(g, i)) if (from[n] === -2) { from[n] = i; queue.push(n); }
  }
  return result(g, order, from, false);
}

// Dijkstra when estimate is 0, A* when it is the distance to the end
function cheapestFirst(g, estimate) {
  const size = g.cells.length;
  const from = new Int32Array(size).fill(-1), best = new Float64Array(size).fill(Infinity);
  const done = new Uint8Array(size), heap = new Heap(), order = [];
  best[g.start] = 0;
  heap.push([estimate(g.start), 0, g.start]);
  while (heap.size) {
    const i = heap.pop()[2];
    if (done[i]) continue;
    done[i] = 1;
    order.push(i);
    if (i === g.end) return result(g, order, from, true);
    for (const n of neighbours(g, i)) {
      const cost = best[i] + costOf(g.cells[n]);
      if (cost < best[n]) {
        best[n] = cost;
        from[n] = i;
        const left = estimate(n);
        heap.push([cost + left, left, n]);
      }
    }
  }
  return result(g, order, from, false);
}

const dijkstra = g => cheapestFirst(g, () => 0);

function astar(g) {
  const ec = g.end % g.cols, er = Math.floor(g.end / g.cols);
  return cheapestFirst(g, i => Math.abs(i % g.cols - ec) + Math.abs(Math.floor(i / g.cols) - er));
}

if (typeof module !== 'undefined') module.exports = { OPEN, WALL, MUD, MUD_COST, bfs, dijkstra, astar };
