let techInfoModal = null;

const techItems = [
  "Bootstrap",
  "Font Awesome",
  "Tailwind CSS",
  "Alpine.js",
  "htmx",
  "jQuery",
  "SweetAlert2",
  "Prism.js",
  "Quill",
  "Select2",
  "Day.js",
  "Axios",
  "Fuse.js",
  "Clipboard.js",
  "Mermaid",
  "MathJax",
  "Lodash",
  "DataTables",
  "Handlebars",
  "Chart.js",
  "ECharts",
  "D3.js",
  "Leaflet",
  "Modernizr",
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

const techInfo = {
  "Bootstrap": {
    title: "Bootstrap",
    summary: "CSSとJavaScriptコンポーネントをまとめたUIフレームワークです。",
    detail: "ボタン、グリッド、フォーム、折りたたみなど、よく使う画面部品を短いHTMLで扱えるようにします。このページではCSSとJSを読み込み、ボタンや表示部品の土台として使っています。"
  },
  "Font Awesome": {
    title: "Font Awesome",
    summary: "アイコンフォントとSVGアイコンのライブラリです。",
    detail: "ブランドアイコンやUIアイコンを、クラス名で表示できます。このページでは見出しや補助表示のアイコンに使っています。"
  },
  "Tailwind CSS": {
    title: "Tailwind CSS",
    summary: "ユーティリティクラスを組み合わせてUIを作るCSSフレームワークです。",
    detail: "余白、色、幅などの小さなクラスをHTMLに付けて見た目を作ります。このページではCDN版を読み込み、検出対象にしています。"
  },
  "Alpine.js": {
    title: "Alpine.js",
    summary: "HTML属性で小さな状態管理を行うJavaScriptフレームワークです。",
    detail: "ReactやVueほど大きな構成を作らず、クリック時の数値更新のような小さな動作をHTML内で扱えます。"
  },
  "htmx": {
    title: "htmx",
    summary: "HTML属性でHTTPリクエストとDOM差し替えを行うライブラリです。",
    detail: "JavaScriptを多く書かずに、ボタンからHTML断片を取得して指定箇所へ差し替えられます。このページではsnippet.htmlを読み込んでいます。"
  },
  "jQuery": {
    title: "jQuery",
    summary: "DOM操作、イベント、Ajaxを簡潔に書くためのJavaScriptライブラリです。",
    detail: "古くから多くのサイトで使われており、技術検出でも拾われやすいライブラリです。このページではボタン操作でテキストを書き換えています。"
  },
  "Prism.js": {
    title: "Prism.js",
    summary: "コードブロックにシンタックスハイライトを付けるライブラリです。",
    detail: "HTML内のcode要素を解析し、言語ごとに色分けします。このページではJavaScriptの短いコード例をハイライトしています。"
  },
  "SweetAlert2": {
    title: "SweetAlert2",
    summary: "確認や通知のダイアログを作るJavaScriptライブラリです。",
    detail: "タイトル、本文、確認・キャンセルボタンを設定できます。このページではみかんの収穫を確認し、選択結果を表示しています。"
  },
  "Quill": {
    title: "Quill",
    summary: "文章を編集しながら書式を付けられるリッチテキストエディターです。",
    detail: "太字や箇条書きをツールバーから設定できます。このページでは短い観察メモを編集できます。編集内容は保存しません。"
  },
  "Select2": {
    title: "Select2",
    summary: "選択欄に検索などの機能を追加するjQueryプラグインです。",
    detail: "選択肢が多い場合でも、文字を入力して候補を絞れます。このページでは4つのみかんの品種を検索して選べます。"
  },
  "Day.js": {
    title: "Day.js",
    summary: "日付と時刻を軽量に扱うJavaScriptライブラリです。",
    detail: "日時の整形、加算、比較などを行えます。このページでは現在時刻をYYYY-MM-DD HH:mm形式に整形しています。"
  },
  "Axios": {
    title: "Axios",
    summary: "HTTP通信を扱うPromiseベースのJavaScriptライブラリです。",
    detail: "fetchに近い用途で、GETやPOSTの通信処理を書きやすくします。このページではHTML断片をGETで取得しています。"
  },
  "Fuse.js": {
    title: "Fuse.js",
    summary: "小規模データ向けのあいまい検索ライブラリです。",
    detail: "完全一致ではなく、近い文字列も候補として探せます。このページでは技術名の配列からchartに近い項目を検索しています。"
  },
  "Clipboard.js": {
    title: "Clipboard.js",
    summary: "クリック操作でテキストをクリップボードへコピーするライブラリです。",
    detail: "data属性でコピー対象を指定できます。このページではtech-zooという文字列をコピーするボタンに使っています。"
  },
  "Mermaid": {
    title: "Mermaid",
    summary: "テキストからフローチャートやシーケンス図を描画するライブラリです。",
    detail: "Markdownに近い記法からSVG図を生成できます。このページではHTML、Library、Detectionの流れを図にしています。"
  },
  "Lodash": {
    title: "Lodash",
    summary: "配列やオブジェクト処理を補助するユーティリティライブラリです。",
    detail: "並べ替え、抽出、グループ化などの処理を短く書けます。このページでは技術名を並べ替えて先頭の候補を表示しています。"
  },
  "MathJax": {
    title: "MathJax",
    summary: "LaTeXなどの記法で書いた数式をブラウザで表示するライブラリです。",
    detail: "分数や指数を含む数式を読みやすく描画できます。このページでは球の体積の式をSVGで表示しています。"
  },
  "DataTables": {
    title: "DataTables",
    summary: "HTMLの表に検索や並べ替えを追加するJavaScriptライブラリです。",
    detail: "入力した文字列で行を絞り込み、見出しから並べ替えられます。このページでは架空の在庫3件をブラウザ内だけで操作しています。"
  },
  "Handlebars": {
    title: "Handlebars",
    summary: "テンプレートとデータを組み合わせてHTMLや文章を作るライブラリです。",
    detail: "テンプレート内の式を入力データで置き換えます。このページでは名前とみかんの個数から紹介文を生成します。入力内容は保存しません。"
  },
  "Chart.js": {
    title: "Chart.js",
    summary: "Canvasベースのグラフ描画ライブラリです。",
    detail: "棒グラフ、折れ線、円グラフなどを簡単に描けます。このページではカテゴリ別の展示数を棒グラフにしています。"
  },
  "ECharts": {
    title: "ECharts",
    summary: "Apache EChartsとして提供される高機能な可視化ライブラリです。",
    detail: "大きなデータや複雑なチャートにも対応します。このページではCanvasレンダラーで小さな棒グラフを描いています。"
  },
  "D3.js": {
    title: "D3.js",
    summary: "データをもとにSVGやHTMLを直接組み立てる可視化ライブラリです。",
    detail: "スケール、軸、データバインディングを細かく制御できます。このページではSVGの棒グラフを生成しています。"
  },
  "Leaflet": {
    title: "Leaflet",
    summary: "軽量なインタラクティブ地図ライブラリです。",
    detail: "地図タイル、マーカー、ポップアップを扱えます。このページでは和歌山市周辺の地図を表示しています。"
  },
  "Modernizr": {
    title: "Modernizr",
    summary: "ブラウザが対応している機能を判定するライブラリです。",
    detail: "ブラウザ名ではなく、実際に使える機能を調べます。このページではCanvas、CSS Grid、ローカル保存の3項目だけを判定しています。"
  },
  "Three.js": {
    title: "Three.js",
    summary: "WebGLを使って3D表現を行うJavaScriptライブラリです。",
    detail: "カメラ、ライト、ジオメトリ、マテリアルを扱いやすくします。このページでは小さな3Dオブジェクトを描画しています。"
  },
  "Swiper": {
    title: "Swiper",
    summary: "スライダーやカルーセルを作るためのライブラリです。",
    detail: "タッチ操作、ページネーション、ループ表示などに対応します。このページでは3枚の短いスライドを表示しています。"
  },
  "GLightbox": {
    title: "GLightbox",
    summary: "画像や動画をオーバーレイ表示するライトボックスライブラリです。",
    detail: "リンク先の画像をページ上のモーダル表示として開けます。このページではOGP画像を開くサンプルに使っています。"
  },
  "GSAP": {
    title: "GSAP",
    summary: "細かなアニメーション制御に使われるJavaScriptライブラリです。",
    detail: "時間、繰り返し、イージングなどを指定して要素を動かせます。このページでは丸い要素を単純に拡大縮小しています。"
  },
  "PWA": {
    title: "PWA",
    summary: "Webアプリをインストール可能なアプリのように扱うための考え方です。",
    detail: "主にWeb App ManifestとService Workerで構成されます。このページでは専用manifestとService Worker登録を確認しています。"
  },
  "JSON-LD / Open Graph": {
    title: "JSON-LD / Open Graph",
    summary: "検索エンジンやSNSへページ情報を伝えるメタデータです。",
    detail: "JSON-LDは構造化データ、Open GraphはSNS共有時のタイトルや画像などに使われます。このページのhead内に埋め込んでいます。"
  }
};

let echartsChart = null;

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

function initTechInfoButtons() {
  document.querySelectorAll(".tech-card").forEach((card) => {
    const heading = card.querySelector("h2");
    const tech = card.dataset.tech;
    if (!heading || !tech || heading.querySelector(".info-button")) {
      return;
    }

    const label = document.createElement("span");
    label.className = "tech-title-text";
    while (heading.firstChild) {
      label.append(heading.firstChild);
    }

    const button = document.createElement("button");
    button.className = "info-button";
    button.type = "button";
    button.textContent = "?";
    button.setAttribute("aria-label", `${tech} の説明を開く`);
    button.addEventListener("click", () => openTechInfo(tech, button));

    heading.append(label, button);
  });

  techInfoModal = window.setupInfoModal({
    modal: document.getElementById("techInfoModal"),
    backdrop: document.getElementById("techInfoBackdrop"),
    closeButton: document.getElementById("techInfoClose"),
  });
}

function openTechInfo(tech, trigger) {
  const modal = document.getElementById("techInfoModal");
  const kicker = document.getElementById("techInfoKicker");
  const title = document.getElementById("techInfoTitle");
  const body = document.getElementById("techInfoBody");
  const info = techInfo[tech] || {
    title: tech,
    summary: "このページで読み込んでいるWeb技術です。",
    detail: "検出確認用の小さな展示として配置しています。"
  };

  if (!modal || !kicker || !title || !body) {
    return;
  }

  kicker.textContent = "技術説明";
  title.textContent = info.title;
  body.innerHTML = "";

  const summary = document.createElement("section");
  const summaryTitle = document.createElement("h3");
  const summaryText = document.createElement("p");
  summaryTitle.textContent = "概要";
  summaryText.textContent = info.summary;
  summary.append(summaryTitle, summaryText);

  const detail = document.createElement("section");
  const detailTitle = document.createElement("h3");
  const detailText = document.createElement("p");
  detailTitle.textContent = "このページでの使い方";
  detailText.textContent = info.detail;
  detail.append(detailTitle, detailText);

  body.append(summary, detail);
  if (techInfoModal) techInfoModal.open(trigger);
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

function initSweetAlertDemo() {
  const button = document.getElementById("sweetAlertButton");
  const status = document.getElementById("sweetAlertStatus");
  if (!button || !status || !window.Swal) {
    return;
  }

  button.addEventListener("click", async () => {
    const result = await Swal.fire({
      title: "みかんを収穫しますか？",
      showCancelButton: true,
      confirmButtonText: "収穫する",
      cancelButtonText: "やめる",
      buttonsStyling: false,
      customClass: {
        popup: "tech-alert",
        confirmButton: "mini-button",
        cancelButton: "mini-button"
      }
    });
    status.textContent = result.isConfirmed ? "収穫しました。" : "収穫を見送りました。";
  });
}

function initQuillDemo() {
  const editor = document.getElementById("quillDemo");
  if (!editor || !window.Quill) {
    return;
  }

  const quill = new Quill(editor, {
    theme: "snow",
    modules: {
      toolbar: ["bold", "italic", { list: "bullet" }]
    }
  });
  quill.root.setAttribute("aria-label", "みかんの観察メモ");
}

function initDataTableDemo() {
  if (!document.getElementById("dataTableDemo") || !window.DataTable) {
    return;
  }

  new DataTable("#dataTableDemo", {
    paging: false,
    info: false,
    order: [[1, "desc"]],
    language: {
      search: "品種を検索:",
      zeroRecords: "一致する品種はありません。",
      emptyTable: "在庫がありません。"
    }
  });
}

function initSelect2Demo() {
  const select = document.getElementById("select2Demo");
  const status = document.getElementById("select2Status");
  if (!select || !status || !window.jQuery?.fn.select2) {
    return;
  }

  const updateSelection = () => {
    status.textContent = `選択中: ${select.selectedOptions[0].textContent}`;
  };
  jQuery(select).select2({
    width: "100%",
    language: {
      noResults: () => "該当する品種はありません。"
    }
  }).on("change", updateSelection);
  updateSelection();
}

function initHandlebarsDemo() {
  const form = document.getElementById("handlebarsForm");
  const name = document.getElementById("handlebarsName");
  const count = document.getElementById("handlebarsCount");
  const target = document.getElementById("handlebarsDemo");
  if (!form || !name || !count || !target || !window.Handlebars) {
    return;
  }

  const template = Handlebars.compile("<strong>{{name}}</strong>さんは、みかんを<strong>{{count}}</strong>個収穫しました。");
  const renderIntroduction = () => {
    target.innerHTML = template({
      name: name.value.trim() || "みかん好き",
      count: count.value
    });
  };
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    renderIntroduction();
  });
  renderIntroduction();
}

function initModernizrDemo() {
  const target = document.getElementById("modernizrDemo");
  if (!target || !window.Modernizr) {
    return;
  }

  const features = [
    ["Canvas", Modernizr.canvas],
    ["CSS Grid", Modernizr.cssgrid],
    ["ローカル保存", Modernizr.localstorage]
  ];
  target.replaceChildren(...features.map(([name, supported]) => {
    const item = document.createElement("li");
    item.textContent = `${name}: ${supported ? "対応" : "非対応"}`;
    return item;
  }));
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
        data: [13, 10, 8, 2],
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

  echartsChart = echarts.init(node, null, { renderer: "canvas" });
  echartsChart.setOption({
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
      data: [13, 10, 8],
      itemStyle: { color: "#2B7A9E" }
    }]
  });
  window.addEventListener("resize", () => {
    if (echartsChart) {
      echartsChart.resize();
    }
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

  navigator.serviceWorker.register("sw.js", { updateViaCache: "none" })
    .then((registration) => {
      registration.update().catch(() => {});
      status.textContent = "登録済み";
    })
    .catch(() => {
      status.textContent = "登録保留";
    });
}

function initPage() {
  initSummary();
  initFilters();
  initTechInfoButtons();
  initJqueryDemo();
  initPrismDemo();
  initSweetAlertDemo();
  initQuillDemo();
  initDataTableDemo();
  initSelect2Demo();
  initHandlebarsDemo();
  initModernizrDemo();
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
