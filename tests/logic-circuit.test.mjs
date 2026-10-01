import test from 'node:test';
import assert from 'node:assert/strict';
import { Circuit, InputReplay, evaluate, sampleCircuit, MAX_NODES } from '../labs/logic-circuit/engine.mjs';

function finish(circuit) {
  let count = 0;
  while (circuit.active && count++ < 200) circuit.step();
  assert.equal(circuit.active, false, '有限の組合せ回路は伝播が完了する');
}
const named = (circuit, label) => circuit.nodes.find(node => node.label === label);

test('複製は未到着の値と時刻を保ち、元の回路を変更しない', () => {
  const original = sampleCircuit('half-adder'), a = named(original, 'A');
  original.setInput(a.id, 1); original.step();
  const copy = original.clone();
  assert.equal(copy.time, 1); assert.deepEqual(copy.pendingGates, original.pendingGates);
  finish(copy); assert.equal(original.time, 1); assert.equal(original.active, true);
  assert.equal(original.values.get(named(original, 'S').id), 1);
  copy.nodes[0].x = 123; assert.equal(original.nodes[0].x, 80);
  finish(original); assert.deepEqual(copy.values, original.values);
});

test('途中で入力を変えた伝播を、同じ途中結果で何度も再生する', () => {
  const original = sampleCircuit('half-adder');
  // 前の実行で時刻が進んでいても、再生は相対時刻で再現する。
  original.time = 20;
  const recording = new InputReplay(original), a = named(original, 'A'), b = named(original, 'B');
  recording.record(original, a.id, 1); original.setInput(a.id, 1);
  const result = circuit => ({ values: [...circuit.values], wires: circuit.wires.map(w => [w.id, w.value]), active: circuit.active });
  const expected = [];
  original.step(); recording.record(original, b.id, 0); original.setInput(b.id, 0); expected.push(result(original));
  while (original.active) { original.step(); expected.push(result(original)); }
  for (let pass = 0; pass < 2; pass++) {
    const replay = recording.clone(), circuit = replay.start(), actual = [];
    assert.equal(circuit.time, 0);
    while (circuit.active) { circuit.step(); replay.apply(circuit); actual.push(result(circuit)); }
    assert.deepEqual(actual, expected);
  }
  assert.equal(original.time, 20 + expected.length);
});

test('再生中に入力を変更しても、残っていた伝播を新しい開始状態に含める', () => {
  const original = sampleCircuit('half-adder'), a = named(original, 'A'), b = named(original, 'B');
  original.time = 7; original.setInput(a.id, 1); original.step();
  const replay = new InputReplay(original);
  replay.record(original, b.id, 0); original.setInput(b.id, 0); finish(original);
  const copy = replay.start();
  while (copy.active) { copy.step(); replay.apply(copy); }
  assert.deepEqual(copy.values, original.values); assert.equal(copy.time, original.time - 8);
});

test('自由な回路で部品を削除・追加しても識別名と保存形式を保つ', () => {
  const circuit = sampleCircuit('empty');
  const first = circuit.addNode('INPUT', 0, 0);
  circuit.addNode('INPUT', 100, 0); circuit.removeNode(first.id);
  circuit.addNode('INPUT', 200, 0); circuit.addNode('OUTPUT', 10000, -10000);
  circuit.settle();
  assert.equal(new Set(circuit.nodes.map(node => node.label)).size, circuit.nodes.length);
  assert.deepEqual(Circuit.fromData(circuit.toData()).toData(), circuit.toData());
  assert.throws(() => circuit.addNode('NOT', 10001, 0));
});

test('基本ゲートの真理値表と未接続の扱い', () => {
  const expected = { AND: [0, 0, 0, 1], OR: [0, 1, 1, 1], XOR: [0, 1, 1, 0], NAND: [1, 1, 1, 0], NOR: [1, 0, 0, 0], XNOR: [1, 0, 0, 1] };
  for (const [type, results] of Object.entries(expected)) for (const [index, inputs] of [[0, 0], [0, 1], [1, 0], [1, 1]].entries()) assert.equal(evaluate(type, inputs), results[index], `${type} ${inputs}`);
  assert.equal(evaluate('NOT', [0]), 1); assert.equal(evaluate('NOT', [1]), 0);
  assert.equal(evaluate('NOT', [null]), null); assert.equal(evaluate('XOR', [null, 0]), null);
  assert.equal(evaluate('AND', [null, 0]), 0); assert.equal(evaluate('OR', [null, 1]), 1);
  assert.equal(evaluate('AND', [null, 1]), null); assert.equal(evaluate('OR', [null, 0]), null);
});

test('A側の変化は両方の分岐へ届き、出力は遅延後に変わる', () => {
  const circuit = sampleCircuit('half-adder');
  const a = named(circuit, 'A'), sum = named(circuit, 'S'), carry = named(circuit, 'C');
  circuit.setInput(a.id, 1);
  assert.equal(circuit.pendingWires.size, 2);
  assert.equal(circuit.values.get(sum.id), 1);
  const arrivals = circuit.step().arrivals;
  assert.equal(arrivals.length, 2);
  assert.ok(arrivals.every(event => circuit.wires.find(w => w.id === event.wireId).from === a.id));
  assert.equal(circuit.values.get(sum.id), 1);
  assert.equal(circuit.step().changes.length, 2);
  assert.equal(circuit.values.get(carry.id), 0);
  circuit.step();
  assert.equal(circuit.values.get(sum.id), 0); assert.equal(circuit.values.get(carry.id), 1);
  assert.equal(circuit.time, 3); assert.equal(circuit.active, false);
});

test('Bの1→0は伝播し、0のままの桁上がり配線にはイベントを出さない', () => {
  const circuit = sampleCircuit('half-adder'), b = named(circuit, 'B');
  circuit.setInput(b.id, 0);
  const arrivals = circuit.step().arrivals;
  assert.equal(arrivals.length, 2); assert.ok(arrivals.every(event => event.after === 0));
  const changes = circuit.step().changes;
  assert.deepEqual(changes.map(change => circuit.node(change.nodeId).type), ['XOR']);
  assert.equal(circuit.pendingWires.size, 1);
  assert.equal(circuit.node(circuit.wires.find(w => w.id === [...circuit.pendingWires.keys()][0]).to).label, 'S');
  finish(circuit);
});

test('同時に届く入力で配線の登録順に依存する一時的なXOR変化を作らない', () => {
  for (const reversed of [false, true]) {
    const circuit = sampleCircuit('half-adder'); named(circuit, 'B').value = 0; circuit.settle();
    if (reversed) circuit.wires.reverse();
    circuit.setInput(named(circuit, 'A').id, 1); circuit.setInput(named(circuit, 'B').id, 1);
    circuit.step();
    const changes = circuit.step().changes;
    assert.ok(changes.every(change => circuit.node(change.nodeId).type !== 'XOR'));
    finish(circuit); assert.equal(circuit.values.get(named(circuit, 'S').id), 0); assert.equal(circuit.values.get(named(circuit, 'C').id), 1);
  }
});

test('全加算器の異なる長さの経路でも、8通りの入力が正しい結果へ収束する', () => {
  for (let value = 0; value < 8; value++) {
    const circuit = sampleCircuit('full-adder');
    const inputs = [(value >> 2) & 1, (value >> 1) & 1, value & 1];
    ['A', 'B', 'Cin'].forEach((label, index) => circuit.setInput(named(circuit, label).id, inputs[index]));
    finish(circuit);
    const total = inputs.reduce((a, b) => a + b, 0);
    assert.equal(circuit.values.get(named(circuit, 'S').id), total % 2);
    assert.equal(circuit.values.get(named(circuit, 'C').id), Math.floor(total / 2));
  }
});

test('自由に作った長いNOT列と分岐に伝播できる', () => {
  const circuit = new Circuit(), input = circuit.addNode('INPUT', 0, 0, 'A');
  let previous = input;
  for (let i = 0; i < 12; i++) { const gate = circuit.addNode('NOT', 100 * i, 0); circuit.connect(previous.id, gate.id, 0); previous = gate; }
  const out = circuit.addNode('OUTPUT', 1300, 0), direct = circuit.addNode('OUTPUT', 1300, 100);
  circuit.connect(previous.id, out.id, 0); circuit.connect(input.id, direct.id, 0); circuit.settle();
  circuit.setInput(input.id, 1); circuit.step();
  assert.equal(circuit.values.get(direct.id), 1); assert.equal(circuit.values.get(out.id), 0);
  finish(circuit); assert.equal(circuit.values.get(out.id), 1);
});

test('未接続は0と区別し、配線の削除後は接続先を再計算する', () => {
  const circuit = new Circuit(), input = circuit.addNode('INPUT', 0, 0), gate = circuit.addNode('NOT', 100, 0), output = circuit.addNode('OUTPUT', 200, 0);
  const wire = circuit.connect(gate.id, output.id, 0); circuit.settle();
  assert.equal(circuit.values.get(output.id), null);
  const inputWire = circuit.connect(input.id, gate.id, 0); circuit.settle();
  assert.equal(circuit.values.get(output.id), 1);
  circuit.removeWire(inputWire.id); circuit.settle(); assert.equal(circuit.values.get(output.id), null);
  circuit.removeNode(gate.id); circuit.settle(); assert.equal(circuit.wires.find(w => w.id === wire.id), undefined);
});

test('接続前に循環、自己接続、重複ドライバー、向きの誤りを止める', () => {
  const circuit = new Circuit(), a = circuit.addNode('NOT', 0, 0), b = circuit.addNode('NOT', 100, 0), source = circuit.addNode('INPUT', 0, 100), output = circuit.addNode('OUTPUT', 200, 0);
  circuit.connect(a.id, b.id, 0);
  assert.throws(() => circuit.connect(b.id, a.id, 0), /循環/);
  assert.throws(() => circuit.connect(a.id, a.id, 0), /循環/);
  assert.throws(() => circuit.connect(source.id, b.id, 0), /接続済み/);
  assert.throws(() => circuit.connect(output.id, a.id, 0), /出力端子/);
  assert.throws(() => circuit.connect(a.id, source.id, 0), /入力端子/);
  assert.equal(circuit.wires.length, 1);
});

test('一時停止中に入力を元に戻すと、届いていない変化を取り消す', () => {
  const circuit = sampleCircuit('half-adder'), a = named(circuit, 'A');
  circuit.setInput(a.id, 1); circuit.setInput(a.id, 0);
  assert.equal(circuit.active, false); assert.equal(circuit.values.get(named(circuit, 'S').id), 1);
  assert.equal(circuit.setInput(a.id, 0), false);
});

test('保存・復元と不正データの検出', () => {
  const original = sampleCircuit('full-adder'); original.setInput(named(original, 'A').id, 1); finish(original);
  const restored = Circuit.fromData(JSON.parse(JSON.stringify(original.toData())));
  assert.deepEqual(restored.toData(), original.toData());
  assert.equal(restored.values.get(named(restored, 'S').id), 1);
  const duplicate = original.toData(); duplicate.nodes.push({ ...duplicate.nodes[0] });
  assert.throws(() => Circuit.fromData(duplicate), /ID/);
  const bad = original.toData(); bad.wires[0].port = 42; assert.throws(() => Circuit.fromData(bad), /入力端子/);
  const position = original.toData(); position.nodes[0].x = Infinity; assert.throws(() => Circuit.fromData(position), /部品/);
});

test('部品数の上限を超えた追加を止める', () => {
  const circuit = new Circuit(); for (let i = 0; i < MAX_NODES; i++) circuit.addNode('INPUT', i, 0);
  assert.throws(() => circuit.addNode('AND', 0, 0), /64個/);
});
