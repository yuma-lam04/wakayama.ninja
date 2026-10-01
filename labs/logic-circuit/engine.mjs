export const GATES = Object.freeze({
  INPUT: { inputs: 0, label: '入力' }, OUTPUT: { inputs: 1, label: '出力' },
  AND: { inputs: 2, label: 'AND' }, OR: { inputs: 2, label: 'OR' },
  NOT: { inputs: 1, label: 'NOT' }, XOR: { inputs: 2, label: 'XOR' },
  NAND: { inputs: 2, label: 'NAND' }, NOR: { inputs: 2, label: 'NOR' },
  XNOR: { inputs: 2, label: 'XNOR' },
});
export const MAX_NODES = 64;
export const MAX_WIRES = 128;
export const signalText = value => value === null ? '?' : String(value);

export function evaluate(type, inputs) {
  const [a, b] = inputs;
  if (type === 'OUTPUT') return a ?? null;
  if (type === 'NOT') return a === null ? null : 1 - a;
  let value;
  if (type === 'AND' || type === 'NAND') value = a === 0 || b === 0 ? 0 : a === 1 && b === 1 ? 1 : null;
  else if (type === 'OR' || type === 'NOR') value = a === 1 || b === 1 ? 1 : a === 0 && b === 0 ? 0 : null;
  else if (type === 'XOR' || type === 'XNOR') value = a === null || b === null ? null : a ^ b;
  else throw new Error('対応していない部品です。');
  return ['NAND', 'NOR', 'XNOR'].includes(type) && value !== null ? 1 - value : value;
}

export class Circuit {
  constructor() {
    this.nodes = [];
    this.wires = [];
    this.values = new Map();
    this.pendingWires = new Map();
    this.pendingGates = new Map();
    this.time = 0;
    this.sequence = 0;
  }
  clone() {
    // 保存用toDataは伝播を含めない。操作履歴・再生には進行中の状態も複製する。
    const copy = new Circuit();
    copy.nodes = this.nodes.map(node => ({ ...node }));
    copy.wires = this.wires.map(wire => ({ ...wire }));
    copy.values = new Map(this.values);
    copy.pendingWires = new Map([...this.pendingWires].map(([id, event]) => [id, { ...event }]));
    copy.pendingGates = new Map(this.pendingGates);
    copy.time = this.time; copy.sequence = this.sequence;
    return copy;
  }
  nextId(prefix) {
    let id;
    do { id = `${prefix}${++this.sequence}`; } while (this.nodes.some(n => n.id === id) || this.wires.some(w => w.id === id));
    return id;
  }
  node(id) { return this.nodes.find(node => node.id === id); }
  addNode(type, x, y, label) {
    if (!Object.hasOwn(GATES, type)) throw new Error('対応していない部品です。');
    if (this.nodes.length >= MAX_NODES) throw new Error(`部品は${MAX_NODES}個まで置けます。`);
    if (![x, y].every(n => Number.isFinite(n) && Math.abs(n) <= 10000)) throw new Error('部品の位置は原点から10000以内にしてください。');
    let count = 1;
    // 削除後に追加しても、履歴や端子の説明で同じ名前を使わない。
    while (this.nodes.some(node => node.label === `${GATES[type].label}${count}`)) count++;
    const node = { id: this.nextId('n'), type, x, y, label: label || `${GATES[type].label}${count}`, value: 0 };
    this.nodes.push(node);
    return node;
  }
  canConnect(from, to, port) {
    const source = this.node(from), target = this.node(to);
    if (!source || !target || source.type === 'OUTPUT') throw new Error('出力端子から入力端子へつないでください。');
    if (!Number.isInteger(port) || port < 0 || port >= GATES[target.type].inputs) throw new Error('入力端子がありません。');
    if (this.wires.some(w => w.to === to && w.port === port)) throw new Error('この入力は接続済みです。配線を削除してからつないでください。');
    // 逆方向に到達できる接続は循環する。初版は組合せ回路だけを扱う。
    const stack = [to], seen = new Set();
    while (stack.length) {
      const id = stack.pop();
      if (id === from) throw new Error('循環する配線には対応していません。組合せ回路を作ってください。');
      if (seen.has(id)) continue;
      seen.add(id);
      this.wires.filter(w => w.from === id).forEach(w => stack.push(w.to));
    }
  }
  connect(from, to, port) {
    this.canConnect(from, to, port);
    if (this.wires.length >= MAX_WIRES) throw new Error(`配線は${MAX_WIRES}本までつなげます。`);
    const wire = { id: this.nextId('w'), from, to, port, value: null };
    this.wires.push(wire);
    return wire;
  }
  removeNode(id) { this.nodes = this.nodes.filter(n => n.id !== id); this.wires = this.wires.filter(w => w.from !== id && w.to !== id); }
  removeWire(id) { this.wires = this.wires.filter(w => w.id !== id); }
  inputs(id) {
    return Array.from({ length: GATES[this.node(id).type].inputs }, (_, port) => this.wires.find(w => w.to === id && w.port === port)?.value ?? null);
  }
  settle() {
    this.pendingWires.clear(); this.pendingGates.clear(); this.values.clear(); this.time = 0;
    const seen = new Set();
    const visit = node => {
      if (seen.has(node.id)) return;
      this.wires.filter(w => w.to === node.id).forEach(w => visit(this.node(w.from)));
      const value = node.type === 'INPUT' ? node.value : evaluate(node.type, this.inputs(node.id));
      this.values.set(node.id, value);
      this.wires.filter(w => w.from === node.id).forEach(w => { w.value = value; });
      seen.add(node.id);
    };
    this.nodes.forEach(visit);
  }
  scheduleWires(id, value) {
    for (const wire of this.wires.filter(w => w.from === id)) {
      // 同じ時刻に入力を再変更した場合は、まだ届いていない値を置き換える。
      if (wire.value === value) this.pendingWires.delete(wire.id);
      else this.pendingWires.set(wire.id, { wireId: wire.id, value, due: this.time + 1 });
    }
  }
  setInput(id, value) {
    const node = this.node(id);
    if (node?.type !== 'INPUT' || ![0, 1].includes(value)) throw new Error('入力は0または1を指定してください。');
    if (node.value === value) return false;
    node.value = value; this.values.set(id, value); this.scheduleWires(id, value);
    return true;
  }
  get active() { return this.pendingWires.size > 0 || this.pendingGates.size > 0; }
  step() {
    if (!this.active) return { time: this.time, arrivals: [], changes: [] };
    this.time++;
    const arrivals = [], changes = [], dirty = new Set();
    for (const [id, event] of this.pendingWires) {
      if (event.due > this.time) continue;
      this.pendingWires.delete(id);
      const wire = this.wires.find(w => w.id === id);
      if (!wire || wire.value === event.value) continue;
      arrivals.push({ wireId: id, before: wire.value, after: event.value });
      wire.value = event.value; dirty.add(wire.to);
    }
    // 同時に届いた入力をまとめて処理し、配線の登録順で計算結果が変わらないようにする。
    for (const [id, due] of this.pendingGates) {
      if (due > this.time) continue;
      this.pendingGates.delete(id);
      const node = this.node(id);
      if (!node) continue;
      const before = this.values.get(id), after = evaluate(node.type, this.inputs(id));
      if (before !== after) {
        this.values.set(id, after); changes.push({ nodeId: id, before, after }); this.scheduleWires(id, after);
      }
    }
    for (const id of dirty) {
      const node = this.node(id);
      if (node.type === 'OUTPUT') {
        const before = this.values.get(id), after = this.inputs(id)[0];
        this.values.set(id, after);
        if (before !== after) changes.push({ nodeId: id, before, after });
      } else if (!this.pendingGates.has(id)) this.pendingGates.set(id, this.time + 1);
    }
    return { time: this.time, arrivals, changes };
  }
  toData() {
    return { version: 1, nodes: this.nodes.map(n => ({ ...n })), wires: this.wires.map(({ id, from, to, port }) => ({ id, from, to, port })) };
  }
  static fromData(data) {
    if (!data || data.version !== 1 || !Array.isArray(data.nodes) || !Array.isArray(data.wires) || data.nodes.length > MAX_NODES || data.wires.length > MAX_WIRES) throw new Error('保存された回路の形式が不正です。');
    const circuit = new Circuit(), ids = new Set();
    const checkId = id => { if (typeof id !== 'string' || !/^[a-zA-Z0-9_-]{1,40}$/.test(id) || ids.has(id)) throw new Error('部品・配線のIDが不正です。'); ids.add(id); };
    for (const node of data.nodes) {
      checkId(node.id);
      if (!Object.hasOwn(GATES, node.type) || ![node.x, node.y].every(n => Number.isFinite(n) && Math.abs(n) <= 10000) || typeof node.label !== 'string' || node.label.length > 30 || ![0, 1].includes(node.value)) throw new Error('保存された部品が不正です。');
      circuit.nodes.push({ id: node.id, type: node.type, x: node.x, y: node.y, label: node.label, value: node.value });
    }
    for (const wire of data.wires) {
      checkId(wire.id); circuit.canConnect(wire.from, wire.to, wire.port);
      circuit.wires.push({ id: wire.id, from: wire.from, to: wire.to, port: wire.port, value: null });
    }
    circuit.settle(); return circuit;
  }
}

export class InputReplay {
  constructor(circuit) { this.before = circuit.clone(); this.events = []; this.advanced = false; }
  record(circuit, id, value) { this.events.push({ tick: circuit.time - this.before.time, id, value }); }
  apply(circuit) {
    const events = this.events.filter(event => event.tick === circuit.time);
    for (const event of events) circuit.setInput(event.id, event.value);
    return events.length > 0;
  }
  start() {
    const circuit = this.before.clone(), origin = circuit.time;
    circuit.time = 0;
    for (const event of circuit.pendingWires.values()) event.due -= origin;
    for (const [id, due] of circuit.pendingGates) circuit.pendingGates.set(id, due - origin);
    this.apply(circuit); return circuit;
  }
  clone() {
    const copy = new InputReplay(this.before);
    copy.events = this.events.map(event => ({ ...event })); copy.advanced = this.advanced;
    return copy;
  }
}

export function sampleCircuit(name) {
  const circuit = new Circuit();
  if (name === 'empty') return circuit;
  const a = circuit.addNode('INPUT', 80, 90, 'A');
  const b = circuit.addNode('INPUT', 80, 280, 'B');
  const xor = circuit.addNode('XOR', 360, 90, name === 'full-adder' ? 'XOR1' : 'XOR');
  const and = circuit.addNode('AND', 360, 280, name === 'full-adder' ? 'AND1' : 'AND');
  circuit.connect(a.id, xor.id, 0); circuit.connect(b.id, xor.id, 1);
  circuit.connect(a.id, and.id, 0); circuit.connect(b.id, and.id, 1);
  if (name === 'full-adder') {
    const cin = circuit.addNode('INPUT', 80, 490, 'Cin');
    const xor2 = circuit.addNode('XOR', 620, 90, 'XOR2');
    const and2 = circuit.addNode('AND', 620, 330, 'AND2');
    const or = circuit.addNode('OR', 870, 300, 'OR');
    const sum = circuit.addNode('OUTPUT', 900, 90, 'S');
    const carry = circuit.addNode('OUTPUT', 1110, 300, 'C');
    circuit.connect(xor.id, xor2.id, 0); circuit.connect(cin.id, xor2.id, 1);
    circuit.connect(xor.id, and2.id, 0); circuit.connect(cin.id, and2.id, 1);
    circuit.connect(and.id, or.id, 0); circuit.connect(and2.id, or.id, 1);
    circuit.connect(xor2.id, sum.id, 0); circuit.connect(or.id, carry.id, 0);
  } else {
    b.value = 1;
    const sum = circuit.addNode('OUTPUT', 700, 90, 'S');
    const carry = circuit.addNode('OUTPUT', 700, 280, 'C');
    circuit.connect(xor.id, sum.id, 0); circuit.connect(and.id, carry.id, 0);
  }
  circuit.settle(); return circuit;
}
