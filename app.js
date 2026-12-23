(() => {
  const $ = id => document.getElementById(id);
  const css = getComputedStyle(document.documentElement);
  const colour = name => css.getPropertyValue('--' + name).trim();
  const C = Object.fromEntries(['board', 'line', 'wall', 'mud', 'ink'].map(n => [n, colour(n)]));
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const narrow = innerWidth < 640;

  const ALGOS = [
    { id: 'bfs', name: 'Breadth-first', find: bfs },
    { id: 'dijkstra', name: 'Dijkstra', find: dijkstra },
    { id: 'astar', name: 'A*', find: astar }
  ];
  const TOOLS = [
    ['<b>Wall<small>Blocks the way completely</small></b>', WALL, 'wall'],
    ['<b>Mud<small>Can be crossed, but costs 5 times more</small></b>', MUD, 'mud'],
    ['<b>Erase<small>Turns walls and mud back to open ground</small></b>', OPEN, 'board']
  ];

  let grid = nameGrid('Cormac', narrow);
  let view = 'race', tool = WALL;
  let tick = 0, playing = true;
  let boards = [], history = [], cursor = null;

  const radios = (box, name, items, on) => {
    box.insertAdjacentHTML('beforeend', items.map(([label, value, c], k) =>
      `<label><input type="radio" autocomplete="off" name="${name}" value="${value}" ${k ? '' : 'checked'}><span>${c ? `<i style="--c:var(--${c})"></i>` : ''}${label}</span></label>`).join(''));
    box.addEventListener('change', e => on(e.target.value));
  };

  function buildBoards() {
    const shown = view === 'race' ? ALGOS : ALGOS.filter(a => a.id === view);
    $('boards').className = view === 'race' ? 'race' : '';
    $('boards').innerHTML = shown.map(a => `<figure style="--c:var(--${a.id})">
      <canvas tabindex="0" role="img" aria-label="${a.name} board. Arrow keys move, space draws, S sets the start, F sets the finish."></canvas>
      <figcaption><b>${a.name}</b><span><strong></strong> checked</span><span><strong></strong> steps</span><span><strong></strong> cost</span></figcaption></figure>`).join('');
    boards = [...$('boards').children].map((el, k) => {
      const canvas = el.querySelector('canvas');
      canvas.addEventListener('pointerdown', down);
      canvas.addEventListener('pointermove', move);
      canvas.addEventListener('click', () => {
        if (canvas.classList.contains('small')) document.querySelector(`[value=${shown[k].id}]`).click();
      });
      canvas.addEventListener('keydown', key);
      canvas.addEventListener('blur', () => { cursor = null; draw(); });
      return { ...shown[k], canvas, ctx: canvas.getContext('2d'), out: el.querySelectorAll('strong'), colour: colour(shown[k].id) };
    });
    size();
    search();
  }

  function size() {
    for (const b of boards) {
      const w = b.canvas.clientWidth, dpr = Math.min(devicePixelRatio || 1, 2);
      b.cell = w / grid.cols;
      b.canvas.style.aspectRatio = `${grid.cols} / ${grid.rows}`;
      b.canvas.width = w * dpr;
      b.canvas.height = w * dpr * grid.rows / grid.cols;
      b.scale = dpr;
      b.canvas.classList.toggle('small', b.cell < 7);
    }
    $('tools').querySelector('legend').textContent = boards[0].cell < 7
      ? 'Tap a board to open it up, then draw on it with these'
      : 'Pick one, then drag on the board to draw';
  }

  function search() {
    for (const b of boards) b.run = b.find(grid);
    refresh();
  }

  const routeTicks = b => b.run.path.length * 1.5;
  const length = () => Math.max(...boards.map(b => b.run.order.length + Math.max(routeTicks(b), 12)));
  const finished = () => tick >= length();

  function drawBoard(b) {
    const { ctx, cell: s, run } = b, { cols, rows, cells } = grid;
    const at = i => [i % cols * s, Math.floor(i / cols) * s];
    const box = (i, k) => { const [x, y] = at(i), d = s * (1 - k) / 2; ctx.fillRect(x + d, y + d, s * k, s * k); };
    ctx.setTransform(b.scale, 0, 0, b.scale, 0, 0);
    ctx.fillStyle = C.board;
    ctx.fillRect(0, 0, cols * s, rows * s);

    ctx.fillStyle = C.line;
    if (s > 7) {
      for (let c = 1; c < cols; c++) ctx.fillRect(c * s - .5, 0, 1, rows * s);
      for (let r = 1; r < rows; r++) ctx.fillRect(0, r * s - .5, cols * s, 1);
    }

    const n = Math.min(Math.floor(tick), run.order.length);
    ctx.fillStyle = b.colour;
    for (let k = 0; k < n; k++) {
      const grow = calm ? 1 : Math.min(1, .25 + (tick - k) / 14);
      ctx.globalAlpha = .62 + .38 * Math.sin(k / run.order.length * 26) ** 2;
      box(run.order[k], grow * (s > 7 ? .94 : 1));
    }
    ctx.globalAlpha = 1;

    for (let i = 0; i < cells.length; i++) {
      if (cells[i] === WALL) { ctx.fillStyle = C.wall; box(i, 1.02); }
      if (cells[i] === MUD) {
        const [x, y] = at(i);
        ctx.fillStyle = C.mud;
        if (s <= 7) { box(i, .6); continue; }
        ctx.beginPath();
        for (const [dx, dy] of [[.3, .3], [.7, .7], [.72, .28], [.28, .72]]) { ctx.moveTo(x + s * dx, y + s * dy); ctx.arc(x + s * dx, y + s * dy, s * .13, 0, 7); }
        ctx.fill();
      }
    }

    const drawn = Math.min(run.path.length, (tick - run.order.length) / 1.5);
    if (run.found && drawn > 1) {
      ctx.beginPath();
      run.path.slice(0, Math.ceil(drawn)).forEach(i => { const [x, y] = at(i); ctx.lineTo(x + s / 2, y + s / 2); });
      ctx.lineJoin = ctx.lineCap = 'round';
      ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(4, s * .56); ctx.stroke();
      ctx.strokeStyle = C.ink; ctx.lineWidth = Math.max(2, s * .3); ctx.stroke();
    }

    const m = Math.max(s, 9);
    const mid = i => at(i).map(v => v + s / 2);
    let [x, y] = mid(grid.start);
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, m * .62, 0, 7); ctx.fill();
    ctx.fillStyle = C.ink; ctx.beginPath(); ctx.arc(x, y, m * .44, 0, 7); ctx.fill();
    [x, y] = mid(grid.end);
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, m * .62, 0, 7); ctx.fill();
    ctx.fillStyle = C.ink;
    ctx.fillRect(x - m * .24, y - m * .4, m * .13, m * .8);
    ctx.beginPath(); ctx.moveTo(x - m * .15, y - m * .4); ctx.lineTo(x + m * .38, y - m * .16); ctx.lineTo(x - m * .15, y + m * .08); ctx.fill();

    if (cursor !== null && document.activeElement === b.canvas) {
      const [cx, cy] = at(cursor);
      ctx.strokeStyle = C.ink; ctx.lineWidth = 3; ctx.strokeRect(cx, cy, s, s);
    }
  }

  function draw() {
    for (const b of boards) {
      drawBoard(b);
      const arrived = tick >= b.run.order.length && b.run.found;
      b.out[0].textContent = Math.min(Math.floor(tick), b.run.order.length);
      b.out[1].textContent = arrived ? b.run.steps : '–';
      b.out[2].textContent = arrived ? b.run.cost : '–';
    }
  }

  function refresh() {
    draw();
    const done = finished();
    $('run').textContent = done ? 'Run again' : playing ? 'Pause' : 'Run';
    $('step').disabled = done || playing;
    $('undo').disabled = !history.length;
    const text = done ? verdict() : '';
    if ($('result').textContent !== text) $('result').textContent = text;
  }

  function verdict() {
    const [first] = boards;
    if (!first.run.found) return 'There is no way through. Erase a wall to open one up.';
    const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
    if (boards.length === 1) {
      const { order, steps, cost } = first.run, best = dijkstra(grid).cost;
      const start = `${first.name} checked ${plural(order.length, 'cell')} to find a route of ${plural(steps, 'step')}.`;
      if (cost > best) return `${start} It costs ${cost} because of the mud. The cheapest route costs ${best}.`;
      return first.id === 'bfs' ? `${start} No other route is cheaper.` : `${start} At a cost of ${cost}, no route is cheaper.`;
    }
    const [b, d, a] = boards.map(x => x.run);
    const checks = a.order.length < d.order.length
      ? `A* matched Dijkstra's route cost of ${d.cost} after checking ${a.order.length} cells instead of ${d.order.length}.`
      : `A* and Dijkstra both checked ${plural(d.order.length, 'cell')}, for a route costing ${d.cost}.`;
    const mud = b.cost > d.cost
      ? ` Breadth-first took ${b.steps < d.steps ? 'fewer' : 'as many'} steps but waded through mud, so its route cost ${b.cost}.`
      : ' Breadth-first found a route just as cheap.';
    return checks + mud;
  }

  let last = 0;
  function frame(now) {
    const dt = Math.min(now - last, 50) / 1000;
    last = now;
    if (playing && !finished()) {
      tick += dt * 9 * 1.65 ** $('speed').value;
      if (finished()) playing = false;
      refresh();
    }
    requestAnimationFrame(frame);
  }

  function restart() {
    tick = calm ? Infinity : 0;
    playing = !calm;
    refresh();
  }

  $('run').onclick = () => {
    if (finished()) return restart();
    playing = !playing;
    refresh();
  };
  $('step').onclick = () => { tick = Math.floor(tick) + 1; refresh(); };

  const remember = () => { history.push({ ...grid, cells: grid.cells.slice() }); if (history.length > 60) history.shift(); };

  function load(next) {
    remember();
    grid = next;
    size();
    search();
    restart();
  }

  function edit(i, held) {
    if (held === 'start' || held === 'end') {
      if (i === grid.start || i === grid.end || grid.cells[i] === WALL) return;
      grid[held] = i;
      if (grid.cells[i] === MUD) grid.cells[i] = OPEN;
    } else {
      if (i === grid.start || i === grid.end || grid.cells[i] === held) return;
      grid.cells[i] = held;
    }
    const wasDone = finished();
    for (const b of boards) b.run = b.find(grid);
    if (wasDone) tick = Infinity;
    refresh();
  }

  let held = null, from = null;
  function cellAt(e) {
    const r = e.target.getBoundingClientRect();
    const clamp = (v, max) => Math.max(0, Math.min(max - 1, Math.floor(v * max)));
    return [clamp((e.clientX - r.left) / r.width, grid.cols), clamp((e.clientY - r.top) / r.height, grid.rows)];
  }
  function down(e) {
    if (e.target.classList.contains('small') || e.button) return;
    e.target.setPointerCapture(e.pointerId);
    const [c, r] = from = cellAt(e), i = r * grid.cols + c;
    const near = j => Math.hypot(j % grid.cols - c, Math.floor(j / grid.cols) - r) * e.target.clientWidth / grid.cols <= (e.pointerType === 'touch' ? 24 : 9);
    held = near(grid.start) ? 'start' : near(grid.end) ? 'end' : tool;
    remember();
    if (typeof held === 'number') edit(i, held);
  }
  function move(e) {
    if (held === null) return;
    const [c, r] = cellAt(e), [c0, r0] = from;
    const n = Math.max(Math.abs(c - c0), Math.abs(r - r0));
    if (typeof held === 'string') { if (n) edit(r * grid.cols + c, held); }
    else for (let k = 1; k <= n; k++) edit(Math.round(r0 + (r - r0) * k / n) * grid.cols + Math.round(c0 + (c - c0) * k / n), held);
    from = [c, r];
  }
  for (const type of ['pointerup', 'pointercancel']) addEventListener(type, () => {
    if (held === null) return;
    held = null;
    const was = history[history.length - 1];
    if (was && was.start === grid.start && was.end === grid.end && was.cells.every((v, i) => v === grid.cells[i])) history.pop();
    refresh();
  });

  function key(e) {
    const go = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
    const act = { ' ': tool, s: 'start', f: 'end' }[e.key];
    if (!go && act === undefined) return;
    e.preventDefault();
    if (cursor === null) cursor = grid.start;
    if (go) {
      const c = Math.max(0, Math.min(grid.cols - 1, cursor % grid.cols + go[0]));
      const r = Math.max(0, Math.min(grid.rows - 1, Math.floor(cursor / grid.cols) + go[1]));
      cursor = r * grid.cols + c;
      draw();
    } else { remember(); edit(cursor, act); }
  }

  $('undo').onclick = () => {
    if (!history.length) return;
    const wasDone = finished();
    grid = history.pop();
    if (wasDone) tick = Infinity;
    search();
  };
  $('clear').onclick = () => { load(emptyGrid(narrow)); };
  $('maze').onclick = () => { load(mazeGrid(narrow)); };
  $('nameform').onsubmit = e => {
    e.preventDefault();
    const name = cleanName($('name').value);
    if (name) load(nameGrid(name, narrow));
    else $('result').textContent = 'Type a name of up to six letters first.';
  };

  radios($('views'), 'view', [['Race all three', 'race'], ['Breadth-first', 'bfs', 'bfs'], ['Dijkstra', 'dijkstra', 'dijkstra'], ['A*', 'astar', 'astar']], v => { view = v; buildBoards(); restart(); });
  radios($('tools'), 'tool', TOOLS, v => { tool = +v; });
  buildBoards();
  restart();
  new ResizeObserver(() => { size(); draw(); }).observe($('boards'));
  requestAnimationFrame(t => { last = t; frame(t); });
})();
