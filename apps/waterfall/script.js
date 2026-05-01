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

function animateWaterfallRibbons() {
  const group = document.getElementById("waterfallRibbons");

  if (!group) {
    return;
  }

  const ribbons = Array.from(group.children);
  const animate = (time) => {
    ribbons.forEach((ribbon, index) => {
      const pulse = 0.5 + Math.sin(time * 0.0025 + index * 1.7) * 0.18;
      ribbon.setAttribute("material", "opacity", Math.max(0.32, pulse).toFixed(2));
    });
    requestAnimationFrame(animate);
  };

  requestAnimationFrame(animate);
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
  applyInfoPanelTexture();
  animateWaterfallRibbons();
  setupWaterfallSound();
  initVrButton();
}

onReady(initPage);
