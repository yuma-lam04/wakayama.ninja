(function () {
  "use strict";

  var TYPE_LABELS = {
    ancestor: "原種",
    mandarin: "マンダリン",
    orange: "オレンジ",
    tangor: "タンゴール",
    tangelo: "タンゼロ",
    lemon: "レモン・ライム",
    grapefruit: "グレープフルーツ",
    pomelo: "ブンタン",
    yuzu: "香酸柑橘",
    virtual: "中間母本",
    other: "その他"
  };

  var ERA_LABELS = {
    ancient: "原種・自然交雑",
    modern: "20世紀育種",
    contemporary: "清見以降"
  };

  var ORIGIN_LABELS = {
    japan: "日本",
    usa: "アメリカ",
    other: "その他"
  };

  var ROLE_LABELS = {
    seed: "種子親",
    pollen: "花粉親",
    unknown: "推定",
    mutation: "枝変わり"
  };

  var state = {
    cy: null,
    nodesById: {},
    edges: [],
    selectedId: null,
    filter: "all",
    positionCache: {}
  };

  function initCitrusTree() {
    if (!window.CITRUS_DATA) {
      setStatus("データを読み込めませんでした。");
      return;
    }

    if (!window.cytoscape) {
      setStatus("グラフライブラリを読み込めませんでした。通信状態を確認してください。");
      return;
    }

    state.nodesById = indexNodes(window.CITRUS_DATA.nodes);
    state.edges = window.CITRUS_DATA.edges.slice();

    initGraph();
    bindSearch();
    bindFilters();
    bindZoomControls();
    bindViewMode();
    bindDetailTabs();

    focusNode("kiyomi", false);
    setStatus("ドラッグで移動、ホイールやピンチで拡大縮小できます。");
  }

  function indexNodes(nodes) {
    return nodes.reduce(function (map, node) {
      map[node.id] = node;
      return map;
    }, {});
  }

  function initGraph() {
    var elements = buildElements();
    var hasDagre = registerDagreLayout();

    state.cy = cytoscape({
      container: document.getElementById("citrusGraph"),
      elements: elements,
      minZoom: 0.25,
      maxZoom: 2.5,
      wheelSensitivity: 0.18,
      boxSelectionEnabled: false,
      style: getGraphStyle(),
      layout: getLayoutConfig(hasDagre)
    });
    window.__citrusCy = state.cy;

    state.cy.on("tap", "node", function (event) {
      focusNode(event.target.id(), true);
    });

    state.cy.on("tap", function (event) {
      if (event.target === state.cy) {
        clearSelection();
      }
    });

    window.addEventListener("resize", debounce(function () {
      state.cy.resize();
      state.cy.fit(undefined, 36);
    }, 180));
  }

  function registerDagreLayout() {
    if (!window.cytoscape || !window.cytoscapeDagre) {
      return false;
    }

    if (!cytoscape.prototype.hasOwnProperty("_citrusDagreRegistered")) {
      cytoscape.use(window.cytoscapeDagre);
      cytoscape.prototype._citrusDagreRegistered = true;
    }

    return true;
  }

  function buildElements() {
    var nodes = window.CITRUS_DATA.nodes.map(function (node) {
      return {
        data: {
          id: node.id,
          label: node.name,
          type: node.type || "other",
          era: node.era || "",
          origin: node.origin || "",
          family: node.family || "",
          wakayama: node.wakayama ? "true" : "false",
          virtual: node.virtual ? "true" : "false",
          uncertain: node.parentUnknown ? "true" : "false"
        },
        classes: [
          "type-" + (node.type || "other"),
          node.family === "kiyomi" ? "family-kiyomi" : "",
          node.wakayama ? "is-wakayama" : "",
          node.virtual ? "is-virtual" : ""
        ].filter(Boolean).join(" ")
      };
    });

    var edges = window.CITRUS_DATA.edges.map(function (edge, index) {
      return {
        data: {
          id: edge.source + "-" + edge.target + "-" + index,
          source: edge.source,
          target: edge.target,
          role: edge.role || "unknown"
        },
        classes: "role-" + (edge.role || "unknown")
      };
    });

    return nodes.concat(edges);
  }

  function getGraphStyle() {
    return [
      {
        selector: "node",
        style: {
          "width": 38,
          "height": 38,
          "shape": "ellipse",
          "background-color": "#FFB84D",
          "border-width": 2,
          "border-color": "#FFFFFF",
          "label": "data(label)",
          "font-family": "\"Noto Sans JP\", sans-serif",
          "font-size": 10,
          "font-weight": 700,
          "color": "#1A1A1A",
          "text-wrap": "wrap",
          "text-max-width": 60,
          "text-valign": "bottom",
          "text-halign": "center",
          "text-margin-y": 6,
          "overlay-opacity": 0
        }
      },
      { selector: ".type-ancestor", style: { "width": 46, "height": 46, "background-color": "#4A7C59", "color": "#1A1A1A" } },
      { selector: ".type-mandarin", style: { "background-color": "#FF9900" } },
      { selector: ".type-orange", style: { "background-color": "#CC7A00", "color": "#1A1A1A" } },
      { selector: ".type-tangor", style: { "background-color": "#FFB84D" } },
      { selector: ".type-tangelo", style: { "background-color": "#F5C542" } },
      { selector: ".type-lemon", style: { "background-color": "#D9D94A" } },
      { selector: ".type-grapefruit", style: { "background-color": "#FFE08A" } },
      { selector: ".type-pomelo", style: { "background-color": "#C8D86D" } },
      { selector: ".type-yuzu", style: { "background-color": "#B6D957" } },
      { selector: ".type-other", style: { "background-color": "#D1D5DB" } },
      {
        selector: ".is-virtual",
        style: {
          "width": 28,
          "height": 28,
          "background-color": "#FFFFFF",
          "border-color": "#6B7280",
          "border-style": "dashed",
          "font-size": 9,
          "color": "#4A4A4A"
        }
      },
      {
        selector: ".is-wakayama",
        style: {
          "border-width": 4,
          "border-color": "#2B7A9E"
        }
      },
      {
        selector: "edge",
        style: {
          "width": 1.5,
          "line-color": "#A6ABB3",
          "target-arrow-color": "#A6ABB3",
          "target-arrow-shape": "triangle",
          "curve-style": "bezier",
          "arrow-scale": 0.8,
          "overlay-opacity": 0
        }
      },
      { selector: ".role-pollen", style: { "line-style": "dashed" } },
      { selector: ".role-unknown", style: { "line-style": "dotted", "line-color": "#C4C8D0", "target-arrow-color": "#C4C8D0" } },
      { selector: ".role-mutation", style: { "line-style": "dashed", "line-color": "#2B7A9E", "target-arrow-color": "#2B7A9E" } },
      {
        selector: ".is-hidden-by-filter",
        style: {
          "display": "none"
        }
      },
      {
        selector: ".is-faded",
        style: {
          "opacity": 0.28
        }
      },
      {
        selector: ".is-highlighted",
        style: {
          "border-width": 5,
          "border-color": "#1A1A1A",
          "z-index": 20
        }
      },
      {
        selector: ".is-related",
        style: {
          "opacity": 1,
          "z-index": 10
        }
      }
    ];
  }

  function getLayoutConfig(hasDagre) {
    if (hasDagre) {
      return {
        name: "dagre",
        rankDir: "TB",
        nodeSep: 36,
        edgeSep: 14,
        rankSep: 88,
        padding: 40,
        animate: false
      };
    }

    return {
      name: "breadthfirst",
      directed: true,
      padding: 64,
      spacingFactor: 1.7,
      animate: false
    };
  }

  function bindSearch() {
    var input = document.getElementById("searchInput");
    var suggestions = document.getElementById("searchSuggestions");
    if (!input || !suggestions) return;

    input.addEventListener("input", function () {
      var matches = findMatches(input.value);
      renderSuggestions(matches);
    });

    input.addEventListener("keydown", function (event) {
      if (event.key !== "Enter") return;
      var matches = findMatches(input.value);
      if (matches[0]) {
        focusNode(matches[0].id, true);
        suggestions.classList.add("hidden");
      }
    });

    document.addEventListener("click", function (event) {
      if (!event.target.closest(".search-box")) {
        suggestions.classList.add("hidden");
      }
    });
  }

  function findMatches(query) {
    var normalized = normalize(query);
    if (!normalized) return [];

    return window.CITRUS_DATA.nodes
      .filter(function (node) {
        return normalize(node.name).indexOf(normalized) !== -1 ||
          normalize(node.reading || "").indexOf(normalized) !== -1 ||
          normalize(node.nameEn || "").indexOf(normalized) !== -1;
      })
      .slice(0, 5);
  }

  function renderSuggestions(matches) {
    var suggestions = document.getElementById("searchSuggestions");
    if (!suggestions) return;

    if (matches.length === 0) {
      suggestions.classList.add("hidden");
      suggestions.innerHTML = "";
      return;
    }

    suggestions.innerHTML = matches.map(function (node) {
      return "<button type=\"button\" role=\"option\" data-id=\"" + escapeHtml(node.id) + "\">" +
        "<strong>" + escapeHtml(node.name) + "</strong>" +
        "<span>" + escapeHtml(TYPE_LABELS[node.type] || TYPE_LABELS.other) + "</span>" +
        "</button>";
    }).join("");

    suggestions.classList.remove("hidden");
    suggestions.querySelectorAll("button").forEach(function (button) {
      button.addEventListener("click", function () {
        focusNode(button.dataset.id, true);
        suggestions.classList.add("hidden");
      });
    });
  }

  function bindFilters() {
    document.querySelectorAll("[data-filter]").forEach(function (button) {
      button.addEventListener("click", function () {
        saveCurrentPositions();
        state.filter = button.dataset.filter;
        document.querySelectorAll("[data-filter]").forEach(function (item) {
          item.classList.toggle("is-active", item === button);
        });
        applyFilter();
      });
    });
  }

  function bindZoomControls() {
    document.querySelectorAll("[data-zoom]").forEach(function (button) {
      button.addEventListener("click", function () {
        if (!state.cy) return;
        var action = button.dataset.zoom;
        if (action === "fit") {
          state.cy.animate({ fit: { eles: state.cy.elements(), padding: 38 } }, { duration: 250 });
          return;
        }

        var factor = action === "in" ? 1.18 : 0.84;
        state.cy.animate({
          zoom: Math.max(state.cy.minZoom(), Math.min(state.cy.maxZoom(), state.cy.zoom() * factor)),
          center: { eles: state.cy.$(":selected") || state.cy.nodes() }
        }, { duration: 180 });
      });
    });
  }

  function applyFilter() {
    if (!state.cy) return;

    state.cy.elements().removeClass("is-faded is-hidden-by-filter is-filter-match is-filter-context");
    var visibleNodeIds = getVisibleNodeIdsForFilter();

    state.cy.nodes().forEach(function (node) {
      var isVisible = visibleNodeIds.has(node.id());
      var isMatch = matchesFilter(node.data());
      node.toggleClass("is-hidden-by-filter", !isVisible);
      node.toggleClass("is-filter-match", isVisible && isMatch);
      node.toggleClass("is-filter-context", isVisible && !isMatch);
      node.toggleClass("is-faded", isVisible && !isMatch);
    });

    state.cy.edges().forEach(function (edge) {
      var visible = !edge.source().hasClass("is-hidden-by-filter") &&
        !edge.target().hasClass("is-hidden-by-filter");
      edge.toggleClass("is-hidden-by-filter", !visible);
      edge.toggleClass("is-faded", visible &&
        edge.source().hasClass("is-filter-context") &&
        edge.target().hasClass("is-filter-context"));
    });

    restoreOrLayoutFilter();
  }

  function getVisibleNodeIdsForFilter() {
    var ids = new Set();

    if (state.filter === "all") {
      state.cy.nodes().forEach(function (node) {
        ids.add(node.id());
      });
      return ids;
    }

    state.cy.nodes().forEach(function (node) {
      if (matchesFilter(node.data())) {
        ids.add(node.id());
        node.connectedEdges().forEach(function (edge) {
          ids.add(edge.source().id());
          ids.add(edge.target().id());
        });
      }
    });

    if (state.selectedId) {
      ids.add(state.selectedId);
      var selected = state.cy.getElementById(state.selectedId);
      selected.connectedEdges().forEach(function (edge) {
        ids.add(edge.source().id());
        ids.add(edge.target().id());
      });
    }

    return ids;
  }

  function matchesFilter(data) {
    if (state.filter === "all") return true;
    if (state.filter === "ancestor") return data.type === "ancestor";
    if (state.filter === "mandarin") return data.type === "mandarin";
    if (state.filter === "yuzu") return data.type === "yuzu" || data.type === "lemon";
    if (state.filter === "modern") return data.era === "modern";
    if (state.filter === "contemporary") return data.era === "contemporary";
    if (state.filter === "kiyomi") return data.family === "kiyomi";
    if (state.filter === "wakayama") return data.wakayama === "true";
    if (state.filter === "uncertain") return data.uncertain === "true" || data.type === "virtual";
    return true;
  }

  function saveCurrentPositions() {
    if (!state.cy) return;

    state.positionCache[state.filter] = {};
    state.cy.nodes(":visible").forEach(function (node) {
      state.positionCache[state.filter][node.id()] = {
        x: node.position("x"),
        y: node.position("y")
      };
    });
  }

  function restoreOrLayoutFilter() {
    var visibleNodes = state.cy.nodes(":visible");
    var cached = state.positionCache[state.filter];

    if (cached && Object.keys(cached).length > 0) {
      visibleNodes.forEach(function (node) {
        if (cached[node.id()]) node.position(cached[node.id()]);
      });
      state.cy.fit(state.cy.elements(":visible"), 64);
      updateSelectionClasses();
      return;
    }

    var layout = state.cy.layout(getLayoutConfig(registerDagreLayout()));
    layout.run();
    layout.promiseOn("layoutstop").then(function () {
      state.cy.fit(state.cy.elements(":visible"), 64);
      updateSelectionClasses();
    });
  }

  function focusNode(id, animate) {
    var nodeData = state.nodesById[id];
    if (!nodeData || !state.cy) return;

    state.selectedId = id;
    ensureSelectedNodeVisible(id);
    state.cy.elements().unselect();

    var node = state.cy.getElementById(id);
    node.select();
    updateSelectionClasses();
    renderDetail(nodeData);

    var viewport = {
      center: { eles: node },
      zoom: Math.max(0.9, Math.min(1.35, state.cy.zoom()))
    };

    if (animate) {
      state.cy.animate(viewport, { duration: 320 });
    } else {
      state.cy.zoom(0.7);
      state.cy.center(node);
    }
  }

  function bindViewMode() {
    var shell = document.querySelector(".tree-shell");
    var button = document.getElementById("fullscreenButton");
    if (!shell || !button) return;

    button.addEventListener("click", function () {
      var isExpanded = shell.classList.toggle("is-expanded");
      document.body.classList.toggle("has-expanded-tree", isExpanded);
      button.setAttribute("aria-pressed", String(isExpanded));
      button.textContent = isExpanded ? "通常表示" : "集中表示";
      refreshGraphSize(isExpanded ? 90 : 48);
    });

    document.addEventListener("keydown", function (event) {
      if (event.key !== "Escape" || !shell.classList.contains("is-expanded")) return;
      shell.classList.remove("is-expanded");
      document.body.classList.remove("has-expanded-tree");
      button.setAttribute("aria-pressed", "false");
      button.textContent = "集中表示";
      refreshGraphSize(48);
    });
  }

  function refreshGraphSize(padding) {
    if (!state.cy) return;

    window.setTimeout(function () {
      state.cy.resize();
      state.cy.fit(state.cy.elements(), padding);
      updateSelectionClasses();
    }, 80);
  }

  function ensureSelectedNodeVisible(id) {
    if (state.filter === "all") return;

    var node = state.cy.getElementById(id);
    if (!node.length || !node.hasClass("is-hidden-by-filter")) return;

    node.removeClass("is-hidden-by-filter is-faded is-filter-context");
    node.addClass("is-filter-match");
    node.connectedEdges().forEach(function (edge) {
      edge.removeClass("is-hidden-by-filter");
      var other = edge.source().id() === id ? edge.target() : edge.source();
      other.removeClass("is-hidden-by-filter");
      if (!matchesFilter(other.data())) {
        other.addClass("is-filter-context is-faded");
      }
    });
  }

  function clearSelection() {
    state.selectedId = null;
    state.cy.elements().unselect();
    state.cy.elements().removeClass("is-highlighted is-related");
    applyFilter();
  }

  function updateSelectionClasses() {
    if (!state.cy) return;
    state.cy.elements().removeClass("is-highlighted is-related");
    if (!state.selectedId) return;

    var node = state.cy.getElementById(state.selectedId);
    var neighborhood = node.closedNeighborhood();
    neighborhood.removeClass("is-faded");
    neighborhood.addClass("is-related");
    node.addClass("is-highlighted");
  }

  function renderDetail(node) {
    setText("detailName", node.name);
    setText("detailReading", [node.nameEn, node.reading].filter(Boolean).join(" / "));
    setText("detailType", TYPE_LABELS[node.type] || TYPE_LABELS.other);
    setText("detailEra", ERA_LABELS[node.era] || "-");
    setText("detailOrigin", ORIGIN_LABELS[node.origin] || "-");
    setText("detailDescription", node.description || "説明文はまだありません。");
    renderRelations("parentLinks", getParents(node.id));
    renderRelations("childLinks", getChildren(node.id));
    renderImages(node.images || []);
  }

  function bindDetailTabs() {
    document.querySelectorAll("[data-detail-tab]").forEach(function (button) {
      button.addEventListener("click", function () {
        setDetailTab(button.dataset.detailTab);
      });
    });
  }

  function setDetailTab(tabName) {
    var isImages = tabName === "images";
    var infoPanel = document.getElementById("infoPanel");
    var imagesPanel = document.getElementById("imagesPanel");
    var infoTab = document.getElementById("infoTab");
    var imagesTab = document.getElementById("imagesTab");

    if (!infoPanel || !imagesPanel || !infoTab || !imagesTab) return;

    infoPanel.classList.toggle("hidden", isImages);
    imagesPanel.classList.toggle("hidden", !isImages);
    infoTab.classList.toggle("is-active", !isImages);
    imagesTab.classList.toggle("is-active", isImages);
    infoTab.setAttribute("aria-selected", String(!isImages));
    imagesTab.setAttribute("aria-selected", String(isImages));
  }

  function renderImages(images) {
    var tabs = document.getElementById("detailTabs");
    var gallery = document.getElementById("imageGallery");
    if (!tabs || !gallery) return;

    if (!images.length) {
      tabs.classList.add("hidden");
      gallery.innerHTML = "";
      setDetailTab("info");
      return;
    }

    tabs.classList.remove("hidden");
    gallery.innerHTML = images.map(function (image) {
      var caption = image.caption
        ? "<figcaption>" + escapeHtml(image.caption) + "</figcaption>"
        : "";
      return "<figure class=\"detail-image\">" +
        "<img src=\"" + escapeHtml(image.src) + "\" alt=\"" + escapeHtml(image.alt || "") + "\" loading=\"lazy\">" +
        caption +
        "</figure>";
    }).join("");
    setDetailTab("info");
  }

  function getParents(id) {
    return state.edges
      .filter(function (edge) { return edge.target === id; })
      .map(function (edge) {
        return {
          node: state.nodesById[edge.source],
          role: edge.role
        };
      })
      .filter(function (item) { return item.node; });
  }

  function getChildren(id) {
    return state.edges
      .filter(function (edge) { return edge.source === id; })
      .map(function (edge) {
        return {
          node: state.nodesById[edge.target],
          role: edge.role
        };
      })
      .filter(function (item) { return item.node; });
  }

  function renderRelations(targetId, relations) {
    var target = document.getElementById(targetId);
    if (!target) return;

    if (relations.length === 0) {
      target.innerHTML = "<span class=\"empty-relation\">なし</span>";
      return;
    }

    target.innerHTML = relations.map(function (relation) {
      return "<button type=\"button\" data-id=\"" + escapeHtml(relation.node.id) + "\">" +
        escapeHtml(relation.node.name) +
        "<span>" + escapeHtml(ROLE_LABELS[relation.role] || ROLE_LABELS.unknown) + "</span>" +
        "</button>";
    }).join("");

    target.querySelectorAll("button").forEach(function (button) {
      button.addEventListener("click", function () {
        focusNode(button.dataset.id, true);
      });
    });
  }

  function setStatus(message) {
    setText("graphStatus", message);
  }

  function setText(id, value) {
    var element = document.getElementById(id);
    if (element) element.textContent = value;
  }

  function normalize(value) {
    return String(value || "").trim().toLowerCase();
  }

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function debounce(callback, wait) {
    var timer = null;
    return function () {
      clearTimeout(timer);
      timer = setTimeout(callback, wait);
    };
  }

  onReady(initCitrusTree);
})();
