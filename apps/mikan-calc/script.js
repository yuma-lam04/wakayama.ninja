/* ========== グローバルナビ(ハンバーガー) ========== */

function initGlobalNav() {
  const nav = document.getElementById('globalNav');
  const toggle = document.getElementById('navToggle');
  const overlay = document.getElementById('navOverlay');
  const close = document.getElementById('navClose');

  if (!toggle || !overlay) return;

  toggle.addEventListener('click', () => {
    nav.classList.add('is-open');
    overlay.classList.add('is-open');
  });

  close.addEventListener('click', () => {
    nav.classList.remove('is-open');
    overlay.classList.remove('is-open');
  });

  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) {
      nav.classList.remove('is-open');
      overlay.classList.remove('is-open');
    }
  });
}

document.addEventListener('DOMContentLoaded', initGlobalNav);

/* ========== Matter.js セットアップ ========== */
const { Engine, Bodies, Body, Composite } = Matter;
const engine = Engine.create({
  enableSleeping: true
});
engine.gravity.y = 1;
const world = engine.world;

const canvas = document.getElementById('bg-canvas');
const ctx = canvas.getContext('2d');

let W = 0, H = 0;
function resize() {
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = W * devicePixelRatio;
  canvas.height = H * devicePixelRatio;
  canvas.style.width = W + 'px';
  canvas.style.height = H + 'px';
  ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
  rebuildWalls();
}

let walls = [];
function rebuildWalls() {
  walls.forEach(w => Composite.remove(world, w));
  walls = [
    Bodies.rectangle(W / 2, H + 30, W * 2, 60, { isStatic: true }),
    Bodies.rectangle(-30, H / 2, 60, H * 2, { isStatic: true }),
    Bodies.rectangle(W + 30, H / 2, 60, H * 2, { isStatic: true })
  ];
  walls.forEach(w => Composite.add(world, w));
}
resize();
window.addEventListener('resize', resize);

/* ========== みかん生成 ========== */

// 画面幅で上限切替(起動時1回だけ判定)
const MAX_BODIES = window.innerWidth >= 768 ? 800 : 200;

const piled = [];
const ascending = new Set(); // 天に召されとる最中の個体

const mikanColors = ['#ff9900', '#ff8a1e', '#ffa726', '#f57c00', '#ffab40'];

function dropMikan(x) {
  const size = 32 + Math.random() * 16; // 32〜48px
  const color = mikanColors[Math.floor(Math.random() * mikanColors.length)];
  const body = Bodies.circle(x, -120, size / 2, {
    restitution: 0.25,
    friction: 0.5,
    density: 0.002,
    sleepThreshold: 30
  });
  Body.setAngularVelocity(body, (Math.random() - 0.5) * 0.15);
  body.render = {
    color,
    size,
    leafDir: Math.random() < 0.5 ? -1 : 1,
    hasLeaf: Math.random() < 0.7
  };
  Composite.add(world, body);
  piled.push(body);
  updateCounter();
}

function dropMany(n) {
  // 現在の数と上限から、今回降らせる最大数を決める
  const room = Math.max(0, MAX_BODIES - piled.length);
  const count = Math.min(Math.abs(Math.floor(n)), room);
  for (let i = 0; i < count; i++) {
    setTimeout(() => {
      dropMikan(40 + Math.random() * (W - 80));
    }, i * 30);
  }
}

// マイナス時:既存みかんを上に吸い上げる
function liftMany(n) {
  const count = Math.min(Math.abs(Math.floor(n)), piled.length);
  if (count === 0) return;

  const candidates = piled.filter(b => !ascending.has(b));
  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
  }
  const targets = candidates.slice(0, count);

  // 召喚中、200ms間隔で全みかんを起こし続ける(浮きっぱなし防止)
  const wakeAll = () => {
    for (const b of piled) {
      if (!ascending.has(b)) Matter.Sleeping.set(b, false);
    }
  };
  const wakeTimer = setInterval(wakeAll, 200);

  targets.forEach((b, i) => {
    setTimeout(() => {
      ascending.add(b);
      Matter.Sleeping.set(b, false);
      // 周辺起こし(下方向に厚く)
      const wakeX = 100;
      const wakeYUp = 60;
      const wakeYDown = 200;
      for (const other of piled) {
        if (other === b || ascending.has(other)) continue;
        const dx = other.position.x - b.position.x;
        const dy = other.position.y - b.position.y;
        if (Math.abs(dx) < wakeX && dy > -wakeYUp && dy < wakeYDown) {
          Matter.Sleeping.set(other, false);
        }
      }
      // 召されとる最中は他と衝突せん
      b.collisionFilter = { group: -1, category: 0x0002, mask: 0x0000 };
      Body.setVelocity(b, { x: (Math.random() - 0.5) * 1.5, y: -3 });
    }, i * 30);
  });

  // 召喚完了後、もう少し待ってからタイマー停止+最終一掃
  setTimeout(() => {
    clearInterval(wakeTimer);
    wakeAll();
  }, count * 30 + 1500);
}

function resetRain() {
  piled.forEach(b => Composite.remove(world, b));
  piled.length = 0;
  ascending.clear();
  updateCounter();
}

function updateCounter() {
  document.getElementById('counter').textContent = `みかん ${piled.length}個`;
}

/* ========== みかん描画 ========== */

function drawMikan(b) {
  const { x, y } = b.position;
  const { color, size, leafDir, hasLeaf } = b.render;
  const r = size / 2;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(b.angle);

  // 本体
  ctx.fillStyle = color;
  ctx.strokeStyle = '#1a1a1a';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // ヘタ(黄緑)
  ctx.fillStyle = '#9bb84a';
  ctx.strokeStyle = '#1a1a1a';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.arc(0, -r * 0.9, r * 0.14, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 葉っぱ
  if (hasLeaf) {
    ctx.save();
    ctx.translate(r * 0.1 * leafDir, -r * 0.95);
    ctx.rotate(leafDir * -0.5);
    ctx.fillStyle = '#4a7c3a';
    ctx.strokeStyle = '#1a1a1a';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.ellipse(r * 0.35 * leafDir, 0, r * 0.4, r * 0.18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // 葉脈
    ctx.strokeStyle = 'rgba(0,0,0,0.3)';
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(r * 0.7 * leafDir, 0);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

function render() {
  ctx.clearRect(0, 0, W, H);
  for (const b of piled) {
    drawMikan(b);
  }
  requestAnimationFrame(render);
}

(function loop() {
  Engine.update(engine, 1000 / 60);
  // 召されとる個体に毎フレーム上向き力、画面外に出たら削除
  for (const b of [...ascending]) {
    Body.applyForce(b, b.position, { x: 0, y: -b.mass * 0.0015 });
    if (b.position.y < -80) {
      const idx = piled.indexOf(b);
      if (idx !== -1) piled.splice(idx, 1);
      Composite.remove(world, b);
      ascending.delete(b);
      updateCounter();
    }
  }
  requestAnimationFrame(loop);
})();
render();

/* ========== 電卓ロジック ========== */

let expr = '';
const exprEl = document.getElementById('expr');
const resultEl = document.getElementById('result');

function updateDisplay() {
  exprEl.textContent = expr || '\u00a0';
}

document.querySelectorAll('.key, .calc-reset').forEach(btn => {
  btn.addEventListener('click', () => {
    const val = btn.dataset.val;
    const act = btn.dataset.act;
    if (val !== undefined) {
      expr += val;
      updateDisplay();
    } else if (act === 'clear') {
      expr = '';
      resultEl.textContent = '0';
      updateDisplay();
    } else if (act === 'reset') {
      resetRain();
    } else if (act === 'equals') {
      try {
        if (!/^[0-9+\-*/().\s]+$/.test(expr)) throw new Error('invalid');
        const result = Function('"use strict";return (' + expr + ')')();
        if (!isFinite(result)) throw new Error('infinite');
        resultEl.textContent = String(result);
        if (result < 0) {
          liftMany(result);
        } else {
          dropMany(result);
        }
        expr = '';
        updateDisplay();
      } catch (e) {
        resultEl.textContent = 'ERR';
      }
    }
  });
});
