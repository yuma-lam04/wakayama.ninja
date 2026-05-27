const techItems = [
  "Bootstrap",
  "Font Awesome",
  "Tailwind CSS",
  "Alpine.js",
  "htmx",
  "jQuery",
  "Prism.js",
  "Day.js",
  "Axios",
  "Fuse.js",
  "Clipboard.js",
  "Mermaid",
  "Lodash",
  "Chart.js",
  "ECharts",
  "D3.js",
  "Leaflet",
  "Three.js",
  "Swiper",
  "GLightbox",
  "GSAP",
  "PWA",
  "Web App Manifest",
  "Service Worker",
  "JSON-LD",
  "Open Graph"
];

function initFilters() {
  const buttons = document.querySelectorAll("[data-filter]");
  const cards = document.querySelectorAll("[data-category]");

  buttons.forEach((button) => {
    button.addEventListener("click", () => {
      const filter = button.dataset.filter;
      buttons.forEach((item) => item.classList.toggle("active", item === button));
      cards.forEach((card) => {
        card.hidden = filter !== "all" && card.dataset.category !== filter;
      });
    });
  });
}

function initSummary() {
  const count = document.getElementById("detectedCount");
  if (count) {
    count.textContent = String(techItems.length);
  }
}

function initJqueryDemo() {
  if (!window.jQuery) {
    return;
  }

  $(".jquery-button").on("click", () => {
    $(".jquery-status").text("jQueryでテキストを更新しました。");
  });
}

function initPrismDemo() {
  if (window.Prism) {
    Prism.highlightAll();
  }
}

function initDayjsDemo() {
  const target = document.getElementById("dayjsDemo");
  if (!target || !window.dayjs) {
    return;
  }

  target.textContent = dayjs().format("YYYY-MM-DD HH:mm");
}

function initAxiosDemo() {
  const target = document.getElementById("axiosDemo");
  if (!target || !window.axios) {
    return;
  }

  axios.get("snippet.html")
    .then((response) => {
      target.textContent = `取得済み: ${String(response.data).replace(/<[^>]+>/g, "").trim()}`;
    })
    .catch(() => {
      target.textContent = "取得を保留しました。";
    });
}

function initFuseDemo() {
  const target = document.getElementById("fuseDemo");
  if (!target || !window.Fuse) {
    return;
  }

  const fuse = new Fuse(techItems);
  const result = fuse.search("chart").map((item) => item.item).join(" / ");
  target.textContent = result ? `検索結果: ${result}` : "検索結果なし";
}

function initClipboardDemo() {
  const status = document.getElementById("copyStatus");
  if (!status || !window.ClipboardJS) {
    return;
  }

  const clipboard = new ClipboardJS("#copyButton");
  clipboard.on("success", () => {
    status.textContent = "コピー済み";
  });
  clipboard.on("error", () => {
    status.textContent = "コピー未完了";
  });
}

function initLodashDemo() {
  if (!window._) {
    return;
  }

  const sample = _.take(_.sortBy(techItems), 5).join(" / ");
  const target = document.getElementById("lodashDemo");
  if (target) {
    target.textContent = `先頭5件: ${sample}`;
  }
}

function initChartDemo() {
  const canvas = document.getElementById("chartDemo");
  if (!canvas || !window.Chart) {
    return;
  }

  new Chart(canvas, {
    type: "bar",
    data: {
      labels: ["UI", "Data", "Browser", "Meta"],
      datasets: [{
        label: "展示数",
        data: [10, 7, 7, 2],
        backgroundColor: ["#FF9900", "#2B7A9E", "#4A7C59", "#CC7A00"],
        borderWidth: 0
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false }
      },
      scales: {
        y: {
          beginAtZero: true,
          ticks: { precision: 0 }
        }
      }
    }
  });
}

function initEchartsDemo() {
  const node = document.getElementById("echartsDemo");
  if (!node || !window.echarts) {
    return;
  }

  const chart = echarts.init(node, null, { renderer: "canvas" });
  chart.setOption({
    grid: { left: 32, right: 12, top: 12, bottom: 28 },
    xAxis: {
      type: "category",
      data: ["UI", "Data", "Browser"]
    },
    yAxis: {
      type: "value",
      minInterval: 1
    },
    series: [{
      type: "bar",
      data: [10, 7, 7],
      itemStyle: { color: "#2B7A9E" }
    }]
  });
}

function initD3Demo() {
  const svg = window.d3 ? d3.select("#d3Demo") : null;
  if (!svg || svg.empty()) {
    return;
  }

  const data = [
    { label: "JS", value: 8 },
    { label: "CSS", value: 4 },
    { label: "Meta", value: 3 },
    { label: "PWA", value: 2 }
  ];
  const width = 520;
  const height = 190;
  const margin = { top: 14, right: 14, bottom: 30, left: 34 };
  const x = d3.scaleBand()
    .domain(data.map((item) => item.label))
    .range([margin.left, width - margin.right])
    .padding(0.32);
  const y = d3.scaleLinear()
    .domain([0, 9])
    .range([height - margin.bottom, margin.top]);

  svg.attr("viewBox", `0 0 ${width} ${height}`);
  svg.selectAll("rect")
    .data(data)
    .join("rect")
    .attr("class", "d3-bar")
    .attr("x", (item) => x(item.label))
    .attr("y", (item) => y(item.value))
    .attr("width", x.bandwidth())
    .attr("height", (item) => y(0) - y(item.value))
    .attr("rx", 4);

  svg.selectAll("text")
    .data(data)
    .join("text")
    .attr("class", "d3-label")
    .attr("x", (item) => x(item.label) + x.bandwidth() / 2)
    .attr("y", height - 9)
    .attr("text-anchor", "middle")
    .text((item) => item.label);
}

function initMapDemo() {
  const mapNode = document.getElementById("mapDemo");
  if (!mapNode || !window.L) {
    return;
  }

  const map = L.map(mapNode, {
    zoomControl: false,
    scrollWheelZoom: false,
    dragging: false,
    doubleClickZoom: false
  }).setView([34.2305, 135.1708], 10);

  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: "&copy; OpenStreetMap"
  }).addTo(map);

  L.marker([34.2305, 135.1708]).addTo(map).bindPopup("和歌山あたり").openPopup();
}

function initThreeDemo() {
  const canvas = document.getElementById("threeDemo");
  if (!canvas || !window.THREE) {
    return;
  }

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  const mikan = new THREE.Mesh(
    new THREE.SphereGeometry(1, 32, 18),
    new THREE.MeshStandardMaterial({ color: 0xff9900, roughness: 0.7 })
  );
  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.12, 0.35, 12),
    new THREE.MeshStandardMaterial({ color: 0x4a7c59, roughness: 0.8 })
  );
  const light = new THREE.DirectionalLight(0xffffff, 2);
  const ambient = new THREE.AmbientLight(0xffffff, 0.8);

  stem.position.y = 1.05;
  light.position.set(2, 3, 4);
  camera.position.z = 4.4;
  scene.add(mikan, stem, light, ambient);

  function resize() {
    const rect = canvas.getBoundingClientRect();
    renderer.setSize(rect.width, rect.height, false);
    camera.aspect = rect.width / rect.height;
    camera.updateProjectionMatrix();
  }

  function render() {
    resize();
    mikan.rotation.y += 0.01;
    stem.rotation.y = mikan.rotation.y;
    renderer.render(scene, camera);
    requestAnimationFrame(render);
  }

  render();
}

function initMermaidDemo() {
  if (!window.mermaid) {
    return;
  }

  mermaid.initialize({
    startOnLoad: false,
    securityLevel: "strict",
    theme: "base",
    themeVariables: {
      primaryColor: "#FFF3E0",
      primaryTextColor: "#1A1A1A",
      primaryBorderColor: "#FF9900",
      lineColor: "#2B7A9E"
    }
  });
  mermaid.run({ querySelector: ".mermaid" }).catch(() => {});
}

function initSwiperDemo() {
  if (!window.Swiper) {
    return;
  }

  new Swiper("#swiperDemo", {
    loop: true,
    pagination: {
      el: ".swiper-pagination",
      clickable: true
    }
  });
}

function initLightboxDemo() {
  if (window.GLightbox) {
    GLightbox({ selector: ".glightbox" });
  }
}

function initGsapDemo() {
  const dot = document.getElementById("gsapDot");
  if (!dot || !window.gsap) {
    return;
  }

  gsap.to(dot, {
    scale: 1.12,
    duration: 0.9,
    repeat: -1,
    yoyo: true,
    ease: "sine.inOut"
  });
}

function initPwaDemo() {
  const status = document.getElementById("pwaStatus");
  if (!status) {
    return;
  }

  if (!("serviceWorker" in navigator)) {
    status.textContent = "非対応";
    return;
  }

  navigator.serviceWorker.register("sw.js")
    .then(() => {
      status.textContent = "登録済み";
    })
    .catch(() => {
      status.textContent = "登録保留";
    });
}

function initPage() {
  initSummary();
  initFilters();
  initJqueryDemo();
  initPrismDemo();
  initDayjsDemo();
  initAxiosDemo();
  initFuseDemo();
  initClipboardDemo();
  initLodashDemo();
  initChartDemo();
  initEchartsDemo();
  initD3Demo();
  initMapDemo();
  initThreeDemo();
  initMermaidDemo();
  initSwiperDemo();
  initLightboxDemo();
  initGsapDemo();
  initPwaDemo();
}

onReady(initPage);
