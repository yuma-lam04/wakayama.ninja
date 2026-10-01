import { Circuit, InputReplay, GATES, sampleCircuit, signalText } from './engine.mjs';

const NS = 'http://www.w3.org/2000/svg';
const STORAGE_KEY = 'labs-logic-circuit-v1';
const svgElement = (tag, attrs = {}, text) => {
  const element = document.createElementNS(NS, tag);
  for (const [name, value] of Object.entries(attrs)) element.setAttribute(name, value);
  if (text !== undefined) element.textContent = text;
  return element;
};

function gateSymbol(type) {
  const group = svgElement('g');
  const isAnd = type === 'AND' || type === 'NAND';
  const isNot = type === 'NOT';
  const inverted = ['NOT', 'NAND', 'NOR', 'XNOR'].includes(type);
  const body = isAnd ? 'M18 8 H48 A24 24 0 0 1 48 56 H18 Z' : isNot ? 'M20 8 L74 32 L20 56 Z' : 'M16 8 Q59 8 82 32 Q59 56 16 56 Q34 32 16 8 Z';
  const input = isNot ? 'M0 32 H20' : isAnd ? 'M0 20 H18 M0 44 H18' : 'M0 20 H24 M0 44 H24';
  const outputX = isAnd ? 72 : isNot ? 74 : 82;
  group.append(svgElement('path', { d: input, class: 'gate-lead' }), svgElement('path', { d: body, class: 'gate-body' }));
  if (type === 'XOR' || type === 'XNOR') group.append(svgElement('path', { d: 'M9 8 Q27 32 9 56', class: 'gate-curve' }));
  if (inverted) group.append(svgElement('circle', { cx: outputX + 5, cy: 32, r: 5, class: 'gate-body' }));
  group.append(svgElement('path', { d: `M${outputX + (inverted ? 10 : 0)} 32 H100`, class: 'gate-lead' }));
  return group;
}

function initPage() {
  const dom = Object.fromEntries(['circuitCanvas', 'world', 'wireLayer', 'nodeLayer', 'animationLayer', 'connectionPreview', 'palette', 'playButton', 'stepButton', 'timeText', 'speedSelect', 'statusText', 'errorText', 'sampleSelect', 'undoButton', 'deleteButton', 'signalsTab', 'signalsPanel', 'waveforms', 'partCount', 'selectionDetail', 'detailContent', 'zoomValue'].map(id => [id, document.getElementById(id)]));
  let circuit = sampleCircuit('half-adder');
  let mode = 'half-adder';
  let selection = null, placing = null, connection = null, gesture = null, suppressClick = false;
  let playing = false, busy = false, generation = 0, animationFrame = 0, finishAnimation = null;
  let replay = null, replaying = false, signalsOpen = false;
  let fitMode = 'initial';
  let storageWarning = '';
  const camera = { x: 0, y: 0, scale: 1 };
  const undo = [], redo = [], history = [];
  let wirePaths = new Map();
  let evaluated = new Set();
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const customOption = new Option('編集中の回路', 'custom'); customOption.disabled = true; dom.sampleSelect.add(customOption);
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) { circuit = Circuit.fromData(JSON.parse(saved)); mode = 'custom'; }
  } catch { storageWarning = '保存された回路を読み込めませんでした。半加算器から始めます。'; }

  function error(message) { dom.errorText.textContent = message; dom.errorText.hidden = false; }
  function clearError() { dom.errorText.hidden = true; dom.errorText.textContent = ''; }
  function status(message) { dom.statusText.textContent = message; }
  function save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(circuit.toData())); }
    catch { document.getElementById('storageNote').textContent = 'ブラウザーの設定により保存できません。ページを閉じると回路が失われます。'; }
  }
  function record(label) {
    history.push({ label, values: new Map(circuit.values) });
    if (history.length > 80) history.shift();
  }
  function resetHistory() { history.length = 0; record('開始'); evaluated.clear(); }
  function capture() {
    return { circuit: circuit.clone(), mode, replay: replay?.clone() ?? null, replaying, history: history.map(item => ({ ...item, values: new Map(item.values) })) };
  }
  function restore(snapshot) {
    circuit = snapshot.circuit.clone(); mode = snapshot.mode; replay = snapshot.replay?.clone() ?? null; replaying = snapshot.replaying;
    history.splice(0, history.length, ...snapshot.history.map(item => ({ ...item, values: new Map(item.values) })));
    evaluated.clear(); selection = null; connection = null; placing = null;
  }
  function pushUndo(snapshot = capture()) { undo.push(snapshot); if (undo.length > 50) undo.shift(); redo.length = 0; }
  function stop() {
    generation++; playing = false; busy = false; cancelAnimationFrame(animationFrame);
    dom.animationLayer.replaceChildren();
    if (finishAnimation) { const finish = finishAnimation; finishAnimation = null; finish(false); }
  }
  function edit(action) {
    const before = capture(); stop(); clearError(); connection = null;
    try {
      action(); pushUndo(before);
      circuit.settle(); mode = 'custom'; replay = null; replaying = false; resetHistory(); save(); render(); return true;
    } catch (cause) { restore(before); error(cause.message); render(); return false; }
  }
  function portPoint(node, kind, port = 0) {
    const x = kind === 'out' ? node.type === 'INPUT' ? 72 : 100 : 0;
    const y = kind === 'in' && GATES[node.type].inputs === 2 ? port === 0 ? 20 : 44 : 32;
    return { x: node.x + x, y: node.y + y };
  }
  function wirePath(from, to, source) {
    // 同じ列の別入力が一本の縦線に見えないよう、経路を少しずらす。
    // 長い接続は接続先寄りで曲げ、途中の列にあるゲートを避けやすくする。
    const column = source ? circuit.nodes.filter(n => n.type !== 'OUTPUT' && Math.abs(n.x - source.x) < 10).sort((a, b) => a.y - b.y) : [];
    const offset = column.length > 1 ? (column.indexOf(source) / (column.length - 1) - .5) * 28 : 0;
    const span = to.x - from.x;
    const mid = from.x + Math.max(28, (span > 300 ? span - 60 : span / 2) + offset);
    return `M${from.x} ${from.y} H${mid} V${to.y} H${to.x}`;
  }
  function worldPoint(event) {
    const point = dom.circuitCanvas.createSVGPoint(); point.x = event.clientX; point.y = event.clientY;
    const inverse = dom.world.getScreenCTM().inverse(); return point.matrixTransform(inverse);
  }
  function moveCamera() {
    dom.world.setAttribute('transform', `translate(${camera.x} ${camera.y}) scale(${camera.scale})`);
    dom.zoomValue.textContent = `${Math.round(camera.scale * 100)}%`;
  }
  function fit(initial = false) {
    fitMode = initial ? 'initial' : 'all';
    const width = dom.circuitCanvas.clientWidth, height = dom.circuitCanvas.clientHeight;
    if (!circuit.nodes.length) { camera.scale = 1; camera.x = 30; camera.y = 55; moveCamera(); return; }
    const minX = Math.min(...circuit.nodes.map(n => n.x)), minY = Math.min(...circuit.nodes.map(n => n.y));
    const maxX = Math.max(...circuit.nodes.map(n => n.x + 110)), maxY = Math.max(...circuit.nodes.map(n => n.y + 110));
    if (initial && width < 560) { camera.scale = .9; camera.x = 30 - minX * .9; camera.y = 55 - minY * .9; }
    else { camera.scale = Math.max(.35, Math.min(1.25, (width - 110) / (maxX - minX), (height - 120) / (maxY - minY))); camera.x = (width - (maxX - minX) * camera.scale) / 2 - minX * camera.scale; camera.y = (height - 55 - (maxY - minY) * camera.scale) / 2 - minY * camera.scale; }
    moveCamera();
  }
  function zoom(factor, screenX, screenY) {
    fitMode = null;
    const rect = dom.circuitCanvas.getBoundingClientRect();
    const x = screenX ?? rect.width / 2, y = screenY ?? rect.height / 2;
    const next = Math.max(.35, Math.min(2.5, camera.scale * factor));
    const ratio = next / camera.scale; camera.x = x - (x - camera.x) * ratio; camera.y = y - (y - camera.y) * ratio; camera.scale = next; moveCamera();
  }
  function drawPort(node, kind, port) {
    const point = portPoint({ ...node, x: 0, y: 0 }, kind, port);
    const group = svgElement('g', { class: `port${kind === 'out' && connection?.from === node.id ? ' is-origin' : ''}`, transform: `translate(${point.x} ${point.y})`, 'data-port-node': node.id, 'data-port-kind': kind, 'data-port-index': port, role: 'button', tabindex: 0, 'data-focus-key': `port-${node.id}-${kind}-${port}`, 'aria-label': `${node.label} ${kind === 'out' ? '出力端子' : `入力端子${port + 1}`}` });
    group.append(svgElement('circle', { r: 14, class: 'port-hit' }), svgElement('circle', { r: 3.6, class: 'port-dot' }));
    return group;
  }
  function renderCanvas() {
    const focusKey = document.activeElement?.getAttribute('data-focus-key');
    dom.wireLayer.replaceChildren(); dom.nodeLayer.replaceChildren(); wirePaths = new Map();
    for (const wire of circuit.wires) {
      const from = portPoint(circuit.node(wire.from), 'out'), to = portPoint(circuit.node(wire.to), 'in', wire.port);
      const d = wirePath(from, to, circuit.node(wire.from));
      const group = svgElement('g', { class: 'wire-group', 'data-wire-id': wire.id, role: 'button', tabindex: 0, 'data-focus-key': `wire-${wire.id}`, 'aria-label': `${circuit.node(wire.from).label}から${circuit.node(wire.to).label}への配線、値${signalText(wire.value)}` });
      if (selection?.kind === 'wire' && selection.id === wire.id) group.append(svgElement('path', { d, class: 'wire-selected' }));
      const path = svgElement('path', { d, class: 'wire', 'data-value': signalText(wire.value), 'data-wire-path': wire.id });
      group.append(path, svgElement('path', { d, class: 'wire-hit' }));
      // 値は配線の終端近くに表示し、交差する線の中央で重なりにくくする。
      group.append(svgElement('text', { x: to.x - 20, y: to.y - 8, class: 'wire-value', 'text-anchor': 'end' }, signalText(wire.value)));
      wirePaths.set(wire.id, path); dom.wireLayer.append(group);
    }
    for (const node of circuit.nodes) {
      const value = circuit.values.get(node.id) ?? null;
      const isSelected = selection?.kind === 'node' && selection.id === node.id;
      const group = svgElement('g', { class: `node${isSelected ? ' is-selected' : ''}${evaluated.has(node.id) ? ' gate-evaluated' : ''}`, transform: `translate(${node.x} ${node.y})`, 'data-node-id': node.id, role: 'group', tabindex: 0, 'data-focus-key': `node-${node.id}`, 'aria-label': `${node.label} ${GATES[node.type].label}部品、値${signalText(value)}${isSelected ? '、選択中' : ''}` });
      group.append(svgElement('rect', { x: -5, y: -5, width: node.type === 'INPUT' || node.type === 'OUTPUT' ? 86 : 110, height: node.type === 'INPUT' || node.type === 'OUTPUT' ? 74 : 110, class: 'node-hit' }));
      if (node.type === 'INPUT' || node.type === 'OUTPUT') {
        const body = svgElement('g', node.type === 'INPUT' ? { class: 'input-switch', 'data-switch-id': node.id, tabindex: 0, role: 'button', 'data-focus-key': `switch-${node.id}`, 'aria-label': `入力${node.label}、${value}。切り替える` } : {});
        // 図形と文字に同じ中心x=32を使い、ラベルと値も上下の中央に置く。
        body.append(svgElement('rect', { x: 0, y: 0, width: 64, height: 64, rx: node.type === 'INPUT' ? 24 : 5, class: node.type === 'INPUT' ? 'input-body' : 'output-body', 'data-value': signalText(value) }));
        body.append(svgElement('text', { x: 32, y: 18, class: 'node-label', 'dominant-baseline': 'middle' }, node.label), svgElement('text', { x: 32, y: 43, class: 'node-value', 'dominant-baseline': 'middle', 'data-value': signalText(value), 'data-node-value': node.id }, signalText(value)));
        group.append(body);
        if (node.type === 'INPUT') group.append(svgElement('path', { d: 'M64 32 H72', class: 'gate-lead' }));
      } else {
        group.append(gateSymbol(node.type));
        group.append(svgElement('text', { x: 50, y: 83, class: 'node-label' }, node.label));
        group.append(svgElement('text', { x: 50, y: 102, class: 'node-meta' }, `${circuit.inputs(node.id).map(signalText).join(',')} → ${signalText(value)}`));
      }
      for (let port = 0; port < GATES[node.type].inputs; port++) group.append(drawPort(node, 'in', port));
      if (node.type !== 'OUTPUT') group.append(drawPort(node, 'out', 0));
      dom.nodeLayer.append(group);
    }
    updateConnectionPreview();
    if (focusKey) dom.circuitCanvas.querySelector(`[data-focus-key="${CSS.escape(focusKey)}"]`)?.focus({ preventScroll: true });
  }
  function updateConnectionPreview(point) {
    if (point && connection) connection.point = point;
    dom.connectionPreview.hidden = !connection;
    dom.connectionPreview.style.display = connection ? '' : 'none';
    if (connection) {
      const from = portPoint(circuit.node(connection.from), 'out');
      dom.connectionPreview.setAttribute('d', wirePath(from, connection.point || { x: from.x + 70, y: from.y }));
    }
  }
  function renderDetail() {
    dom.detailContent.replaceChildren();
    if (!selection) { dom.selectionDetail.hidden = true; return; }
    const title = document.createElement('h2'), lines = [];
    if (selection.kind === 'node') {
      const node = circuit.node(selection.id); if (!node) { selection = null; dom.selectionDetail.hidden = true; return; }
      title.textContent = `${node.label}の判断`;
      const values = circuit.inputs(node.id);
      const descriptions = { AND: '両方の入力が1なら、出力は1。', NAND: '両方の入力が1なら、出力は0。', OR: 'どちらかの入力が1なら、出力は1。', NOR: '両方の入力が0なら、出力は1。', XOR: '入力の値が異なれば、出力は1。', XNOR: '入力の値が同じなら、出力は1。', NOT: '入力の0と1を反転します。', INPUT: '中央をクリックして、0と1を切り替えます。', OUTPUT: '配線から届いた値を表示します。' };
      if (values.length) lines.push(`入力：${values.map(signalText).join('・')}`);
      lines.push(descriptions[node.type], `現在の${node.type === 'OUTPUT' ? '値' : '出力'}：${signalText(circuit.values.get(node.id) ?? null)}`);
      if (values.includes(null)) lines.push('「?」は入力が未接続・未確定の状態です。');
    } else {
      const wire = circuit.wires.find(w => w.id === selection.id); if (!wire) { selection = null; dom.selectionDetail.hidden = true; return; }
      title.textContent = `${circuit.node(wire.from).label} → ${circuit.node(wire.to).label}`;
      lines.push(`現在の値：${signalText(wire.value)}`);
      const event = circuit.pendingWires.get(wire.id);
      if (event) lines.push(`次に届く値：${signalText(event.value)}`);
    }
    dom.detailContent.append(title);
    for (const line of lines) { const p = document.createElement('p'); p.textContent = line; dom.detailContent.append(p); }
  }
  function renderWaveforms() {
    if (!signalsOpen) return;
    const nodes = circuit.nodes.filter(n => n.type === 'INPUT' || n.type === 'OUTPUT');
    if (!nodes.length) { dom.waveforms.textContent = '入力または出力を配置すると、変化の履歴が表示されます。'; return; }
    const snapshots = history.slice(-18), width = Math.max(240, dom.waveforms.clientWidth), height = 27 + nodes.length * 27;
    const svg = svgElement('svg', { viewBox: `0 0 ${width} ${height}`, height, role: 'img', 'aria-label': `${nodes.map(n => `${n.label}=${signalText(circuit.values.get(n.id) ?? null)}`).join('、')}。入力と出力の変化の履歴。` });
    const x = index => 65 + index * (width - 90) / Math.max(1, snapshots.length - 1);
    snapshots.forEach((snapshot, index) => {
      if (index % Math.max(1, Math.ceil(snapshots.length / 5)) === 0 || index === snapshots.length - 1) {
        svg.append(svgElement('line', { x1: x(index), x2: x(index), y1: 18, y2: height, stroke: 'var(--wa-gray-light)' }));
        svg.append(svgElement('text', { x: x(index), y: 12, 'text-anchor': 'middle', fill: 'var(--wa-gray)', 'font-size': 11 }, snapshot.label));
      }
    });
    nodes.forEach((node, row) => {
      const base = 43 + row * 27;
      svg.append(svgElement('text', { x: 3, y: base - 3, fill: 'var(--wa-ink-light)', 'font-size': 11 }, node.label.slice(0, 6)));
      let previous = null, d = '';
      snapshots.forEach((snapshot, index) => {
        const value = snapshot.values.get(node.id) ?? null;
        const y = base - (value === null ? 6 : value * 13);
        if (!index) d = `M${x(index)} ${y}`;
        else { d += ` H${x(index)} V${y}`; }
        if (value === null) svg.append(svgElement('text', { x: x(index), y: y - 2, fill: 'var(--wa-gray)', 'font-size': 11 }, '?'));
        previous = y;
      });
      if (snapshots.length === 1) d += ` H${width - 25}`;
      svg.append(svgElement('path', { d, fill: 'none', stroke: node.type === 'INPUT' ? 'var(--wa-sea)' : 'var(--wa-orange)', 'stroke-width': 1.8 }));
      svg.append(svgElement('text', { x: width - 14, y: previous + 4, fill: 'var(--wa-ink-light)', 'font-size': 11, 'text-anchor': 'middle' }, signalText(circuit.values.get(node.id) ?? null)));
    });
    dom.waveforms.replaceChildren(svg);
  }
  function renderControls() {
    dom.playButton.textContent = playing ? '一時停止' : !circuit.active && replay?.advanced ? 'もう一度' : '再生';
    dom.playButton.disabled = !circuit.active && !playing && !replay?.advanced;
    dom.playButton.setAttribute('aria-label', !circuit.active && replay?.advanced ? '直前の入力変化をもう一度再生' : dom.playButton.textContent);
    dom.stepButton.disabled = busy || !circuit.active;
    dom.undoButton.disabled = undo.length === 0; dom.deleteButton.disabled = !selection;
    dom.timeText.textContent = `t = ${circuit.time}`;
    dom.partCount.textContent = `部品 ${circuit.nodes.length} ／ 配線 ${circuit.wires.length}`;
    dom.sampleSelect.value = mode;
    dom.palette.querySelectorAll('button').forEach(button => button.setAttribute('aria-pressed', String(placing === button.dataset.type)));
  }
  function render() { renderCanvas(); renderDetail(); renderControls(); renderWaveforms(); }
  function animateWires(duration) {
    return new Promise(resolve => {
      finishAnimation = resolve; dom.animationLayer.replaceChildren();
      const particles = [...circuit.pendingWires.values()].filter(event => event.due <= circuit.time + 1).map((event, index) => {
        const path = wirePaths.get(event.wireId);
        const wire = circuit.wires.find(w => w.id === event.wireId);
        if (!path || !wire || wire.value === event.value) return null;
        const d = path.getAttribute('d'), length = path.getTotalLength(), bounds = path.getBBox();
        const maskId = `signal-front-mask-${index}`;
        const mask = svgElement('mask', { id: maskId, maskUnits: 'userSpaceOnUse', x: bounds.x - 4, y: bounds.y - 4, width: bounds.width + 8, height: bounds.height + 8 });
        const reveal = svgElement('path', { d, fill: 'none', stroke: 'white', 'stroke-width': 6, 'stroke-dasharray': `0 ${length}` });
        mask.append(reveal);
        const front = svgElement('g', { class: 'signal-front', mask: `url(#${maskId})` });
        // 到着先の値はまだ更新せず、通過済みの区間だけを新しい色で覆う。
        // 背景で旧色を消してから描くので、未知値の破線も正しく表示できる。
        front.append(svgElement('path', { d, class: 'signal-front-cover' }), svgElement('path', { d, class: 'signal-front-value', 'data-value': signalText(event.value) }));
        const dot = svgElement('circle', { r: 6 / camera.scale, class: 'signal-particle', 'data-animation-wire': event.wireId });
        const label = svgElement('text', { class: 'particle-value' }, signalText(event.value));
        if (!reducedMotion) dom.animationLayer.append(mask, front);
        return { path, reveal, dot, label, length };
      }).filter(Boolean);
      // 交差する配線の新しい色が、ほかの配線上の点を隠さないよう点は最後に置く。
      if (!reducedMotion) for (const { dot, label } of particles) dom.animationLayer.append(dot, label);
      let start;
      function frame(now) {
        if (start === undefined) start = now;
        const progress = Math.min(1, (now - start) / duration);
        if (!reducedMotion) for (const { path, reveal, dot, label, length } of particles) {
          const distance = length * progress, point = path.getPointAtLength(distance);
          reveal.setAttribute('stroke-dasharray', `${distance} ${length}`);
          dot.setAttribute('cx', point.x); dot.setAttribute('cy', point.y); dot.setAttribute('r', 6 / camera.scale);
          label.setAttribute('x', point.x); label.setAttribute('y', point.y - 11 / camera.scale); label.style.fontSize = `${11 / camera.scale}px`;
        }
        if (progress < 1) animationFrame = requestAnimationFrame(frame);
        else { dom.animationLayer.replaceChildren(); finishAnimation = null; resolve(true); }
      }
      animationFrame = requestAnimationFrame(frame);
    });
  }
  async function advance() {
    if (busy || !circuit.active) return;
    busy = true; const token = generation; renderControls();
    const complete = await animateWires(reducedMotion && !playing ? 1 : Number(dom.speedSelect.value));
    if (!complete || token !== generation) return;
    const result = circuit.step(); busy = false; evaluated = new Set(result.changes.map(change => change.nodeId)); record(`t${result.time}`);
    if (replay) replay.advanced = true;
    if (replaying && replay.apply(circuit)) { evaluated.clear(); record('入力'); }
    if (!circuit.active) { playing = false; replaying = false; }
    render();
    const arrivals = result.arrivals.map(({ wireId, after }) => { const wire = circuit.wires.find(w => w.id === wireId); return `${circuit.node(wire.from).label}→${circuit.node(wire.to).label}に${signalText(after)}`; });
    status(circuit.active ? arrivals.length ? `${arrivals.slice(0, 3).join('、')}が届きました。` : 'ゲートの入力から出力を計算しました。' : '伝播が完了しました。入力を変えて、次の変化を試せます。');
    if (playing) advance();
  }
  function toggleInput(id) {
    stop(); clearError(); pushUndo(); const node = circuit.node(id);
    if (!circuit.active || !replay || replaying) replay = new InputReplay(circuit);
    replaying = false; replay.record(circuit, id, 1 - node.value);
    circuit.setInput(id, 1 - node.value); evaluated.clear(); record('入力'); save(); render();
    status(`${node.label}を${node.value}に変更しました。${circuit.active ? '再生か1段進むで、変化を追えます。' : circuit.wires.some(w => w.from === id) ? '伝わる値の変化はありません。' : 'つながる配線はありません。'}`);
  }
  function addPart(type, point) {
    placing = null;
    if (edit(() => { const node = circuit.addNode(type, Math.round(point.x / 10) * 10, Math.round(point.y / 10) * 10); selection = { kind: 'node', id: node.id }; })) { status('出力端子から入力端子へつなげます。'); dom.nodeLayer.querySelector(`[data-node-id="${selection.id}"]`)?.focus({ preventScroll: true }); }
  }
  function handlePort(port) {
    clearError();
    const kind = port.dataset.portKind, nodeId = port.dataset.portNode;
    if (kind === 'out') { connection = connection?.from === nodeId ? null : { from: nodeId }; placing = null; renderCanvas(); renderControls(); status(connection ? '接続先の入力端子を選んでください。Escapeで取り消せます。' : '配線を取り消しました。'); return; }
    if (!connection) { error('先に出力端子を選んでください。'); return; }
    const from = connection.from, index = Number(port.dataset.portIndex);
    if (edit(() => { const wire = circuit.connect(from, nodeId, index); selection = { kind: 'wire', id: wire.id }; })) status('配線しました。入力を切り替えると、変化を追えます。');
  }
  function suppressNextClick() { suppressClick = true; setTimeout(() => { suppressClick = false; }, 0); }
  function pick(event) {
    if (suppressClick) return;
    const port = event.target.closest('.port'); if (port) { handlePort(port); return; }
    const input = event.target.closest('.input-switch'); if (input) { toggleInput(input.dataset.switchId); return; }
    const node = event.target.closest('.node'), wire = event.target.closest('.wire-group');
    if (node || wire) { selection = { kind: node ? 'node' : 'wire', id: node?.dataset.nodeId || wire.dataset.wireId }; dom.selectionDetail.hidden = false; render(); return; }
    if (placing) { addPart(placing, worldPoint(event)); return; }
    connection = null; selection = null; render();
  }
  dom.circuitCanvas.addEventListener('click', pick);
  dom.circuitCanvas.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    const port = event.target.closest('.port'), node = event.target.closest('.node');
    if (port) { if (port.dataset.portKind === 'out') gesture = { kind: 'port', from: port.dataset.portNode, x: event.clientX, y: event.clientY, moved: false }; else return; }
    else if (event.target.closest('.wire-group')) return;
    else if (node) { const item = circuit.node(node.dataset.nodeId); gesture = { kind: 'node', id: item.id, start: worldPoint(event), x: event.clientX, y: event.clientY, original: { x: item.x, y: item.y }, moved: false, before: capture() }; }
    else if (!placing && !connection) gesture = { kind: 'pan', x: event.clientX, y: event.clientY, original: { x: camera.x, y: camera.y }, moved: false };
    else return;
  });
  dom.circuitCanvas.addEventListener('pointermove', event => {
    const point = worldPoint(event);
    if (connection) updateConnectionPreview(point);
    if (!gesture) return;
    const dx = event.clientX - gesture.x, dy = event.clientY - gesture.y;
    if (!gesture.moved && Math.abs(dx) + Math.abs(dy) < 5) return;
    // クリックの段階では端子・スイッチにイベントを届ける。捕捉はドラッグ開始後だけ行う。
    if (!gesture.moved) { gesture.moved = true; dom.circuitCanvas.setPointerCapture(event.pointerId); if (gesture.kind === 'node') stop(); }
    dom.circuitCanvas.classList.add('is-dragging');
    if (gesture.kind === 'port') { connection = { from: gesture.from, point }; updateConnectionPreview(); }
    else if (gesture.kind === 'pan') { fitMode = null; camera.x = gesture.original.x + dx; camera.y = gesture.original.y + dy; moveCamera(); }
    else { const node = circuit.node(gesture.id); node.x = Math.max(-9900, Math.min(9900, gesture.original.x + point.x - gesture.start.x)); node.y = Math.max(-9900, Math.min(9900, gesture.original.y + point.y - gesture.start.y)); renderCanvas(); }
  });
  function endGesture(event, canceled = false) {
    if (!gesture) return;
    const ended = gesture; gesture = null; dom.circuitCanvas.classList.remove('is-dragging');
    if (!ended.moved) return;
    suppressNextClick();
    if (ended.kind === 'port') {
      const target = document.elementFromPoint(event.clientX, event.clientY)?.closest('.port');
      if (!canceled && target?.dataset.portKind === 'in') handlePort(target);
      else { connection = null; updateConnectionPreview(); }
    } else if (ended.kind === 'node') {
      if (canceled) { const node = circuit.node(ended.id); Object.assign(node, ended.original); }
      else { pushUndo(ended.before); save(); }
      render();
    }
  }
  dom.circuitCanvas.addEventListener('pointerup', event => endGesture(event));
  dom.circuitCanvas.addEventListener('pointercancel', event => endGesture(event, true));
  dom.circuitCanvas.addEventListener('wheel', event => { event.preventDefault(); const rect = dom.circuitCanvas.getBoundingClientRect(); zoom(Math.exp(-event.deltaY * .0015), event.clientX - rect.left, event.clientY - rect.top); }, { passive: false });
  dom.circuitCanvas.addEventListener('dragover', event => { if (event.dataTransfer.types.includes('application/x-logic-part')) { event.preventDefault(); event.dataTransfer.dropEffect = 'copy'; } });
  dom.circuitCanvas.addEventListener('drop', event => { event.preventDefault(); const type = event.dataTransfer.getData('application/x-logic-part'); if (Object.hasOwn(GATES, type)) addPart(type, worldPoint(event)); });
  for (const [type, { label }] of Object.entries(GATES)) {
    const button = document.createElement('button'); button.type = 'button'; button.className = 'part-tool'; button.dataset.type = type; button.draggable = true; button.setAttribute('aria-label', `${label}を配置`); button.setAttribute('aria-pressed', 'false');
    const icon = svgElement('svg', { viewBox: '0 0 100 64', class: 'part-icon', 'aria-hidden': 'true' });
    if (type === 'INPUT' || type === 'OUTPUT') icon.append(svgElement('rect', { x: 20, y: 8, width: 60, height: 48, rx: type === 'INPUT' ? 20 : 4, class: 'gate-body' }), svgElement('text', { x: 50, y: 32, 'text-anchor': 'middle', 'dominant-baseline': 'middle', fill: 'var(--wa-ink-light)', 'font-size': 24 }, type === 'INPUT' ? '0' : '1'));
    else icon.append(gateSymbol(type));
    const name = document.createElement('span'); name.textContent = label; button.append(icon, name);
    button.addEventListener('dragstart', event => { event.dataTransfer.setData('application/x-logic-part', type); event.dataTransfer.effectAllowed = 'copy'; });
    button.addEventListener('click', () => { connection = null; placing = placing === type ? null : type; clearError(); renderCanvas(); renderControls(); status(placing ? `${label}を置く場所をクリックしてください。` : '部品の配置を取り消しました。'); });
    dom.palette.append(button);
  }
  dom.playButton.addEventListener('click', () => {
    if (playing) { stop(); renderControls(); status('一時停止しました。'); return; }
    if (!circuit.active && replay?.advanced) {
      const positions = new Map(circuit.nodes.map(node => [node.id, { x: node.x, y: node.y }]));
      circuit = replay.start(); circuit.nodes.forEach(node => Object.assign(node, positions.get(node.id)));
      history.length = 0; history.push({ label: '開始', values: new Map(replay.before.values) });
      evaluated.clear(); replaying = true; clearError(); record('入力'); render();
    }
    if (circuit.active) { playing = true; advance(); }
  });
  dom.stepButton.addEventListener('click', () => { playing = false; advance(); });
  dom.sampleSelect.addEventListener('change', () => {
    const chosen = dom.sampleSelect.value;
    if (chosen === 'custom') return;
    if (mode === 'custom' && circuit.nodes.length && !confirm('編集中の回路をサンプルに置き換えますか？「1つ戻す」で戻せます。')) { dom.sampleSelect.value = mode; return; }
    stop(); pushUndo(); circuit = sampleCircuit(chosen); mode = chosen; replay = null; replaying = false; connection = null; selection = null; placing = null; clearError(); resetHistory(); save(); render(); fit(true); status(chosen === 'empty' ? '部品を選び、盤面に置いて回路を作れます。' : '入力を切り替えて、変化を再生できます。');
  });
  function deleteSelection() {
    if (!selection) return;
    const target = selection;
    edit(() => { if (target.kind === 'node') circuit.removeNode(target.id); else circuit.removeWire(target.id); selection = null; });
    status('選択した部品・配線を削除しました。');
  }
  dom.deleteButton.addEventListener('click', deleteSelection);
  function moveHistory(from, to) {
    if (!from.length) return;
    stop(); to.push(capture()); restore(from.pop()); clearError(); save(); render();
  }
  dom.undoButton.addEventListener('click', () => { moveHistory(undo, redo); status('操作を1つ戻しました。'); });
  dom.signalsTab.addEventListener('click', () => {
    signalsOpen = !signalsOpen; dom.signalsPanel.classList.toggle('is-open', signalsOpen);
    dom.signalsPanel.inert = !signalsOpen; dom.signalsPanel.setAttribute('aria-hidden', String(!signalsOpen));
    dom.signalsTab.setAttribute('aria-expanded', String(signalsOpen)); dom.signalsTab.querySelector('span').textContent = signalsOpen ? '▾' : '▴'; renderWaveforms();
  });
  document.getElementById('zoomIn').addEventListener('click', () => zoom(1.2));
  document.getElementById('zoomOut').addEventListener('click', () => zoom(1 / 1.2));
  document.getElementById('fitButton').addEventListener('click', () => fit());
  document.getElementById('closeDetail').addEventListener('click', () => { dom.selectionDetail.hidden = true; });
  const info = window.setupInfoModal({ modal: document.getElementById('helpModal'), backdrop: document.getElementById('helpBackdrop'), closeButton: document.getElementById('helpClose') });
  document.getElementById('helpButton').addEventListener('click', event => info.open(event.currentTarget));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') { placing = null; connection = null; dom.selectionDetail.hidden = true; renderCanvas(); renderControls(); return; }
    if (event.target.closest('input,textarea') || !document.getElementById('helpModal').classList.contains('hidden') || document.getElementById('navOverlay').classList.contains('is-open')) return;
    if ((event.key === 'Delete' || event.key === 'Backspace') && selection) { event.preventDefault(); deleteSelection(); }
    else if ((event.ctrlKey || event.metaKey) && ['z', 'y'].includes(event.key.toLowerCase())) {
      event.preventDefault(); if (event.key.toLowerCase() === 'y' || event.shiftKey) moveHistory(redo, undo); else moveHistory(undo, redo);
    }
    else if (event.key === 'Enter' || event.key === ' ') {
      if (event.target === dom.circuitCanvas && placing) {
        event.preventDefault(); const rect = dom.circuitCanvas.getBoundingClientRect();
        addPart(placing, worldPoint({ clientX: rect.left + rect.width / 2 - 40, clientY: rect.top + rect.height / 2 - 32 })); return;
      }
      const port = event.target.closest('.port'), input = event.target.closest('.input-switch'), node = event.target.closest('.node'), wire = event.target.closest('.wire-group');
      if (port) { event.preventDefault(); handlePort(port); }
      else if (input) { event.preventDefault(); toggleInput(input.dataset.switchId); }
      else if (node || wire) { event.preventDefault(); selection = { kind: node ? 'node' : 'wire', id: node?.dataset.nodeId || wire.dataset.wireId }; dom.selectionDetail.hidden = false; render(); }
    }
    else if (event.target.matches('.node') && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) {
      event.preventDefault(); const node = circuit.node(event.target.dataset.nodeId);
      edit(() => { node.x = Math.max(-9900, Math.min(9900, node.x + (event.key === 'ArrowLeft' ? -10 : event.key === 'ArrowRight' ? 10 : 0))); node.y = Math.max(-9900, Math.min(9900, node.y + (event.key === 'ArrowUp' ? -10 : event.key === 'ArrowDown' ? 10 : 0))); });
    }
  });
  new ResizeObserver(() => renderWaveforms()).observe(dom.waveforms);
  new ResizeObserver(() => { if (fitMode) fit(fitMode === 'initial'); }).observe(dom.circuitCanvas);
  resetHistory(); render(); requestAnimationFrame(() => fit(true));
  if (storageWarning) error(storageWarning);
}

window.onReady(initPage);
