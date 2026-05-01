function createPanelTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 512;

  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "rgba(0, 0, 0, 0)";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = "#ffffff";
  ctx.textBaseline = "top";
  ctx.font = '700 58px "Noto Sans JP", sans-serif';
  ctx.fillText("那智の滝（那智大滝）", 56, 54);

  ctx.font = '400 44px "Noto Sans JP", sans-serif';
  const lines = [
    "落差: 133m",
    "幅:   13m",
    "日本三名瀑のひとつ",
  ];

  lines.forEach((line, index) => {
    ctx.fillText(line, 64, 158 + index * 78);
  });

  return canvas;
}

async function checkVrSupport() {
  if (!navigator.xr || typeof navigator.xr.isSessionSupported !== "function") {
    return false;
  }

  try {
    return await navigator.xr.isSessionSupported("immersive-vr");
  } catch (error) {
    return false;
  }
}

function applyInfoPanelTexture() {
  const panel = document.getElementById("infoPanelText");

  if (!panel || !window.THREE) {
    return;
  }

  const applyTexture = () => {
    const mesh = panel.getObject3D("mesh");
    if (!mesh) return;

    const texture = new THREE.CanvasTexture(createPanelTexture());
    texture.needsUpdate = true;
    mesh.material.map = texture;
    mesh.material.transparent = true;
    mesh.material.needsUpdate = true;
  };

  if (panel.hasLoaded) {
    applyTexture();
  } else {
    panel.addEventListener("loaded", applyTexture, { once: true });
  }
}

function createWaterTexture(time) {
  const canvas = createWaterTexture.canvas || document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 2048;
  createWaterTexture.canvas = canvas;

  const ctx = canvas.getContext("2d");
  const offset = (time * 0.28) % canvas.height;

  const gradient = ctx.createLinearGradient(0, 0, canvas.width, 0);
  gradient.addColorStop(0, "rgba(176, 212, 232, 0.52)");
  gradient.addColorStop(0.2, "rgba(255, 255, 255, 0.86)");
  gradient.addColorStop(0.5, "rgba(234, 248, 255, 0.72)");
  gradient.addColorStop(0.75, "rgba(255, 255, 255, 0.9)");
  gradient.addColorStop(1, "rgba(176, 212, 232, 0.48)");

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
  ctx.lineWidth = 10;
  for (let i = -canvas.height; i < canvas.height * 2; i += 140) {
    const y = i + offset;
    ctx.beginPath();
    ctx.moveTo(40, y);
    ctx.bezierCurveTo(120, y + 18, 180, y - 24, 250, y + 12);
    ctx.bezierCurveTo(320, y + 44, 400, y - 18, 480, y + 20);
    ctx.stroke();
  }

  ctx.strokeStyle = "rgba(43, 122, 158, 0.24)";
  ctx.lineWidth = 5;
  for (let x = 50; x < canvas.width; x += 82) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + Math.sin(time * 0.004 + x) * 26, canvas.height);
    ctx.stroke();
  }

  return canvas;
}

function registerWaterComponents() {
  if (!window.AFRAME || AFRAME.components["water-sheet-flow"]) {
    return;
  }

  AFRAME.registerComponent("water-sheet-flow", {
    init() {
      this.texture = null;
      this.mesh = null;
    },
    tick(time) {
      if (!window.THREE) return;

      this.mesh = this.mesh || this.el.getObject3D("mesh");
      if (!this.mesh) return;

      if (!this.texture) {
        this.texture = new THREE.CanvasTexture(createWaterTexture(time));
        this.texture.wrapS = THREE.ClampToEdgeWrapping;
        this.texture.wrapT = THREE.RepeatWrapping;
        this.mesh.material.map = this.texture;
        this.mesh.material.transparent = true;
      } else {
        createWaterTexture(time);
        this.texture.needsUpdate = true;
      }

      this.mesh.material.needsUpdate = true;
    },
  });

  AFRAME.registerComponent("falling-drop-pulse", {
    init() {
      this.drops = Array.from(this.el.querySelectorAll(".falling-drop"));
    },
    tick(time) {
      this.drops.forEach((drop, index) => {
        const pulse = 0.5 + Math.sin(time * 0.0025 + index * 1.7) * 0.18;
        drop.setAttribute("material", "opacity", Math.max(0.32, pulse).toFixed(2));
      });
    },
  });
}

async function setupWaterfallSound() {
  const sound = document.getElementById("waterfallSound");

  if (!sound || typeof fetch !== "function") {
    return;
  }

  try {
    const response = await fetch("waterfall.mp3", {
      method: "HEAD",
      cache: "no-store",
    });

    if (!response.ok) {
      return;
    }

    sound.setAttribute(
      "sound",
      "src: url(waterfall.mp3); autoplay: true; loop: true; positional: true; distanceModel: inverse; refDistance: 18; rolloffFactor: 0.8; volume: 0.85"
    );
  } catch (error) {
    // Audio is optional. Missing or blocked audio must not stop the VR scene.
  }
}

function attachWaterComponents() {
  const sheet = document.getElementById("waterSheet");
  const group = document.getElementById("waterfallRibbons");

  if (sheet) {
    sheet.setAttribute("water-sheet-flow", "");
  }

  if (group) {
    group.setAttribute("falling-drop-pulse", "");
  }
}

function initVrButton() {
  const scene = document.getElementById("waterfallScene");
  const button = document.getElementById("enterVrButton");
  const message = document.getElementById("vrUnsupportedMessage");

  if (!scene || !button || !message) {
    return;
  }

  checkVrSupport().then((supported) => {
    if (!supported) {
      button.classList.add("hidden");
      message.classList.remove("hidden");
    }
  });

  button.addEventListener("click", () => {
    if (typeof scene.enterVR === "function") {
      scene.enterVR();
    }
  });
}

function initPage() {
  registerWaterComponents();
  applyInfoPanelTexture();
  attachWaterComponents();
  setupWaterfallSound();
  initVrButton();
}

onReady(initPage);
