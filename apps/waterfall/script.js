function initWaterfall() {
  const viewer = document.getElementById("viewer");
  const scene = document.getElementById("waterfallScene");
  const loading = document.getElementById("loading");
  const vrButton = document.getElementById("enterVrButton");
  const message = document.getElementById("vrMessage");
  const controls = document.getElementById("viewControl");
  const sound = document.getElementById("sound");
  const expand = document.getElementById("expand");
  const motion = document.getElementById("motion");
  const spots = [...document.querySelectorAll("[data-spot]")];
  if (!window.AFRAME || !window.THREE) {
    loading.textContent = "3D表示を読み込めませんでした。ページを再読み込みしてください。";
    return;
  }

  // Blender のカメラ位置。足元をリグの原点にしてヘッドセットの高さを反映する。
  const views = {
    shrine: { eye: new THREE.Vector3(-11, -22.4, 145), pitch: 23, fov: 60 },
    river: { eye: new THREE.Vector3(-9.8, -10.6, 80), pitch: 31, fov: 72 },
  };
  const rig = document.getElementById("cameraRig").object3D;
  const aim = document.getElementById("aim").object3D;
  const camera = scene.camera;
  const initialPosition = camera.position.clone();
  const initialRotation = camera.quaternion.clone();
  const landscape = createLandscape(THREE);
  scene.object3D.add(landscape.group);
  let current;
  let yaw;
  let pitch;
  let zoom;
  const pointers = new Map();
  let changing = false;
  let paused = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let soundEnabled = false;
  let audio;

  // 姿勢の追跡はVR中だけヘッドセットに任せる。
  function updateView() {
    if (!current || scene.is("vr-mode")) return;
    pitch = THREE.MathUtils.clamp(pitch, -89, 89);
    zoom = THREE.MathUtils.clamp(zoom, 0.42, 1.32);
    // 縦長の画面では左の扁額まで入るように中心をずらす。
    const offset = current === views.shrine && viewer.clientWidth < viewer.clientHeight ? 6 : 0;
    aim.rotation.set(THREE.MathUtils.degToRad(pitch), THREE.MathUtils.degToRad(yaw + offset), 0, "YXZ");
    camera.fov = Math.min(95, current.fov * zoom);
    camera.updateProjectionMatrix();
  }

  function forward() {
    return -THREE.MathUtils.radToDeg(Math.atan2(-current.eye.x, current.eye.z));
  }

  function resetView() {
    if (!current) return;
    yaw = forward();
    pitch = current.pitch;
    zoom = 1;
    updateView();
  }

  async function selectSpot(name) {
    const next = views[name];
    if (changing || next === current) return;
    changing = true;
    loading.classList.remove("hidden");
    loading.textContent = "読み込み中…";
    vrButton.disabled = true;
    try {
      // 使う位置だけ取得し、行き来するときは同じ背景を再利用する。
      next.mesh ??= await landscape.load(name, next.eye);
      if (current) scene.object3D.remove(current.mesh);
      current = next;
      rig.position.copy(next.eye);
      rig.position.y -= 1.6;
      scene.object3D.add(next.mesh);
      resetView();
      spots.forEach(button => button.setAttribute("aria-pressed", button.dataset.spot === name));
      loading.classList.add("hidden");
      vrButton.disabled = false;
      message.classList.add("hidden");
    } catch (error) {
      console.error(error);
      // 2地点目で通信に失敗したら、直前の景色をそのまま操作できるようにする。
      if (current) {
        loading.classList.add("hidden");
        vrButton.disabled = false;
        message.textContent = "景色を読み込めませんでした。もう一度場所を選んでください。";
        message.classList.remove("hidden");
        return;
      }
      loading.textContent = "景色を読み込めませんでした。";
      const retry = document.createElement("button");
      retry.type = "button";
      retry.textContent = "再読み込み";
      retry.addEventListener("click", () => selectSpot(name));
      loading.append(retry);
    } finally {
      changing = false;
    }
  }

  // 表示領域の中だけドラッグを受け取り、画面外で離しても操作を終了する。
  function span() {
    const [a, b] = [...pointers.values()];
    return Math.hypot(b.clientX - a.clientX, b.clientY - a.clientY);
  }
  controls.addEventListener("pointerdown", event => {
    if (!current || event.button !== 0 || pointers.size >= 2) return;
    controls.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, event);
  });
  controls.addEventListener("pointermove", event => {
    const last = pointers.get(event.pointerId);
    if (!last) return;
    if (pointers.size === 2) {
      const before = span();
      pointers.set(event.pointerId, event);
      if (before > 0) zoom *= before / Math.max(1, span());
    } else {
      const speed = camera.fov / controls.clientHeight;
      yaw += (event.clientX - last.clientX) * speed;
      pitch += (event.clientY - last.clientY) * speed;
      pointers.set(event.pointerId, event);
    }
    updateView();
  });
  controls.addEventListener("lostpointercapture", event => pointers.delete(event.pointerId));
  controls.addEventListener("keydown", event => {
    switch (event.key) {
      case "ArrowRight": yaw -= 5; break;
      case "ArrowLeft": yaw += 5; break;
      case "ArrowUp": pitch += 5; break;
      case "ArrowDown": pitch -= 5; break;
      case "Home": resetView(); break;
      case "+":
      case "=": zoom /= 1.12; break;
      case "-": zoom *= 1.12; break;
      default: return;
    }
    event.preventDefault();
    updateView();
  });
  controls.addEventListener("wheel", event => {
    if (!current || event.ctrlKey || (!document.fullscreenElement && !viewer.classList.contains("expanded"))) return;
    event.preventDefault();
    zoom *= Math.exp(event.deltaY * 0.001);
    updateView();
  }, { passive: false });

  function toggleIcon(button, active, label) {
    button.classList.toggle("active", active);
    button.setAttribute("aria-label", label);
    button.title = label;
  }

  // 一時停止中も音の設定は保持し、再生時にだけ音を出す。
  async function syncPlayback() {
    toggleIcon(motion, paused, paused ? "再生" : "一時停止");
    try {
      if (soundEnabled && !paused) {
        audio ??= waterfallAudio();
        await audio.resume();
      } else if (audio) {
        await audio.suspend();
      }
    } catch {
      soundEnabled = false;
      message.textContent = "この環境では音を再生できません。";
      message.classList.remove("hidden");
    }
    sound.setAttribute("aria-pressed", soundEnabled);
    sound.classList.toggle("active", soundEnabled);
  }
  motion.addEventListener("click", () => {
    paused = !paused;
    syncPlayback();
  });
  sound.addEventListener("click", () => {
    soundEnabled = !soundEnabled;
    syncPlayback();
  });
  syncPlayback();
  spots.forEach(button => button.addEventListener("click", () => selectSpot(button.dataset.spot)));
  document.getElementById("resetView").addEventListener("click", resetView);
  document.getElementById("gestureHint").textContent = matchMedia("(pointer: coarse)").matches
    ? "スワイプで見回す" : "ドラッグで見回す";

  // 通常時とVRで共通の描画ループを使い、復帰した瞬間に水が飛ばないようにする。
  AFRAME.registerComponent("nachi-flow", {
    tick(time, delta) {
      if (!paused && current && !document.hidden) {
        landscape.clock.value += Math.min(80, delta || 0) / 1000;
      }
    },
  });
  scene.setAttribute("nachi-flow", "");

  // 全画面APIが使えない端末では表示領域をウィンドウいっぱいに広げる。
  function syncSize() {
    const full = document.fullscreenElement === viewer || viewer.classList.contains("expanded");
    document.body.classList.toggle("view-expanded", full);
    toggleIcon(expand, full, full ? "全画面を終了" : "全画面");
    scene.resize();
    updateView();
  }
  document.addEventListener("fullscreenchange", syncSize);
  expand.addEventListener("click", async () => {
    if (document.fullscreenElement === viewer) return document.exitFullscreen();
    if (!viewer.classList.contains("expanded") && viewer.requestFullscreen) {
      try {
        await viewer.requestFullscreen();
        return;
      } catch { /* 端末の制限がある場合はCSSで表示する。 */ }
    }
    viewer.classList.toggle("expanded");
    syncSize();
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && viewer.classList.contains("expanded")) {
      viewer.classList.remove("expanded");
      syncSize();
    }
  });
  new ResizeObserver(() => {
    if (!scene.is("vr-mode")) syncSize();
  }).observe(viewer);

  if (navigator.xr?.isSessionSupported) {
    navigator.xr.isSessionSupported("immersive-vr")
      .then(ok => vrButton.classList.toggle("hidden", !ok))
      .catch(() => {});
  }
  vrButton.addEventListener("click", async () => {
    try {
      await scene.enterVR();
    } catch {
      message.textContent = "VRを開始できませんでした。ヘッドセットの接続を確認してください。";
      message.classList.remove("hidden");
    }
  });
  scene.addEventListener("enter-vr", () => {
    if (current) aim.rotation.set(0, THREE.MathUtils.degToRad(forward()), 0);
  });
  scene.addEventListener("exit-vr", () => requestAnimationFrame(() => {
    // ヘッドセットの最後の姿勢を通常表示に残さない。
    camera.position.copy(initialPosition);
    camera.quaternion.copy(initialRotation);
    syncSize();
  }));
  selectSpot("shrine");
}

function waterfallAudio() {
  const context = new AudioContext();
  const source = context.createBufferSource();
  source.buffer = context.createBuffer(1, context.sampleRate * 6, context.sampleRate);
  const data = source.buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  source.loop = true;
  for (const [frequency, level] of [[170, 0.41], [1600, 0.093], [6400, 0.031]]) {
    const filter = context.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = frequency;
    const gain = context.createGain();
    gain.gain.value = level;
    source.connect(filter).connect(gain).connect(context.destination);
  }
  source.start();
  return context;
}

onReady(() => {
  const scene = document.getElementById("waterfallScene");
  if (scene.hasLoaded || !window.AFRAME) initWaterfall();
  else scene.addEventListener("loaded", initWaterfall, { once: true });
});
