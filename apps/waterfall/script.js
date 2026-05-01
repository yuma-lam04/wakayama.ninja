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

function createRockGeometry() {
  const width = 34;
  const height = 142;
  const geometry = new THREE.PlaneGeometry(width, height, 16, 64);
  const position = geometry.attributes.position;

  for (let index = 0; index < position.count; index += 1) {
    const x = position.getX(index);
    const y = position.getY(index);
    const ridge =
      Math.sin(x * 0.75 + y * 0.08) * 0.42 +
      Math.sin(x * 1.7 - y * 0.05) * 0.18 +
      Math.cos(y * 0.13) * 0.12;
    position.setZ(index, ridge);
  }

  geometry.computeVertexNormals();
  return geometry;
}

function createWaterfallGeometry() {
  const geometry = new THREE.PlaneGeometry(13, 132, 8, 80);
  const position = geometry.attributes.position;

  for (let index = 0; index < position.count; index += 1) {
    const x = position.getX(index);
    const y = position.getY(index);
    const wave = Math.sin(y * 0.18 + x * 0.9) * 0.16 + Math.sin(y * 0.43) * 0.05;
    position.setZ(index, wave);
  }

  geometry.computeVertexNormals();
  return geometry;
}

function createBasinGeometry() {
  const geometry = new THREE.BufferGeometry();
  const radialSegments = 56;
  const rings = 6;
  const vertices = [];
  const indices = [];

  for (let ring = 0; ring <= rings; ring += 1) {
    const t = ring / rings;
    const radius = 2 + t * 8.5;
    const y = -2.15 + Math.pow(t, 1.7) * 2.2;

    for (let segment = 0; segment < radialSegments; segment += 1) {
      const angle = (segment / radialSegments) * Math.PI * 2;
      const ripple = Math.sin(segment * 0.7 + ring * 1.9) * 0.08;
      vertices.push(
        Math.cos(angle) * (radius + ripple),
        y,
        Math.sin(angle) * (radius * 0.72 + ripple)
      );
    }
  }

  for (let ring = 0; ring < rings; ring += 1) {
    for (let segment = 0; segment < radialSegments; segment += 1) {
      const current = ring * radialSegments + segment;
      const next = ring * radialSegments + ((segment + 1) % radialSegments);
      const below = (ring + 1) * radialSegments + segment;
      const belowNext = (ring + 1) * radialSegments + ((segment + 1) % radialSegments);
      indices.push(current, below, next);
      indices.push(next, below, belowNext);
    }
  }

  geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function registerWaterComponents() {
  if (!window.AFRAME || AFRAME.components["water-curtain-flow"]) {
    return;
  }

  AFRAME.registerComponent("water-curtain-flow", {
    init() {
      this.texture = new THREE.CanvasTexture(createWaterTexture(0));
      this.texture.wrapS = THREE.ClampToEdgeWrapping;
      this.texture.wrapT = THREE.RepeatWrapping;
      this.material = new THREE.MeshBasicMaterial({
        map: this.texture,
        transparent: true,
        opacity: 0.88,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      this.mesh = new THREE.Mesh(createWaterfallGeometry(), this.material);
      this.el.setObject3D("mesh", this.mesh);
    },
    tick(time) {
      if (!window.THREE) return;
      createWaterTexture(time);
      this.texture.needsUpdate = true;
    },
  });

  AFRAME.registerComponent("rock-wall-mesh", {
    init() {
      const material = new THREE.MeshStandardMaterial({
        color: 0x4a4a4a,
        roughness: 0.95,
        metalness: 0,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(createRockGeometry(), material);
      this.el.setObject3D("mesh", mesh);
    },
  });

  AFRAME.registerComponent("basin-bowl", {
    init() {
      const material = new THREE.MeshStandardMaterial({
        color: 0x123f5d,
        roughness: 0.8,
        metalness: 0,
        transparent: true,
        opacity: 0.56,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(createBasinGeometry(), material);
      this.el.setObject3D("mesh", mesh);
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
  const rockWall = document.getElementById("rockWallMesh");
  const basin = document.getElementById("basinMesh");

  if (sheet) {
    sheet.setAttribute("water-curtain-flow", "");
  }

  if (group) {
    group.setAttribute("falling-drop-pulse", "");
  }

  if (rockWall) {
    rockWall.setAttribute("rock-wall-mesh", "");
  }

  if (basin) {
    basin.setAttribute("basin-bowl", "");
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
