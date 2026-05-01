(function () {
  "use strict";

  var STORAGE_KEY = "wakayamaFlashcards.cards.v1";
  var ACTIVITY_STORAGE = "wakayamaFlashcards.activity.v1";
  var API_KEY_STORAGE = "wakayamaFlashcards.anthropicKey.v1";
  var SETTINGS_STORAGE = "wakayamaFlashcards.aiSettings.v2";
  var PROVIDERS = {
    anthropic: {
      label: "Anthropic Claude",
      keyLabel: "Anthropic APIキー",
      keyPlaceholder: "sk-ant-...",
      defaultModel: "claude-sonnet-4-6",
      models: ["claude-sonnet-4-6", "claude-opus-4-7"],
    },
    gemini: {
      label: "Google Gemini",
      keyLabel: "Gemini APIキー",
      keyPlaceholder: "AIza...",
      defaultModel: "gemini-2.5-flash",
      models: ["gemini-2.5-flash", "gemini-2.5-pro", "gemini-2.0-flash"],
    },
    openai: {
      label: "OpenAI",
      keyLabel: "OpenAI APIキー",
      keyPlaceholder: "sk-...",
      defaultModel: "gpt-5.2",
      models: ["gpt-5.2", "gpt-5-mini", "gpt-5-nano", "gpt-4.1"],
    },
  };
  var state = {
    cards: [],
    reviewQueue: [],
    reviewIndex: 0,
    isBackVisible: false,
    generatedCards: [],
    activity: {},
    selectedActivityDate: formatDateKey(new Date()),
    aiSettings: {
      provider: "anthropic",
      keys: {
        anthropic: "",
        gemini: "",
        openai: "",
      },
      models: {
        anthropic: PROVIDERS.anthropic.defaultModel,
        gemini: PROVIDERS.gemini.defaultModel,
        openai: PROVIDERS.openai.defaultModel,
      },
    },
  };

  function $(id) {
    return document.getElementById(id);
  }

  function todayStart() {
    var date = new Date();
    date.setHours(0, 0, 0, 0);
    return date;
  }

  function addDays(days) {
    var date = todayStart();
    date.setDate(date.getDate() + days);
    return date.toISOString();
  }

  function formatDateKey(date) {
    var year = date.getFullYear();
    var month = String(date.getMonth() + 1).padStart(2, "0");
    var day = String(date.getDate()).padStart(2, "0");
    return year + "-" + month + "-" + day;
  }

  function uid() {
    return "card-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);
  }

  function normalizeCard(raw) {
    return {
      id: String(raw.id || uid()),
      front: String(raw.front || "").trim(),
      back: String(raw.back || "").trim(),
      qualification: String(raw.qualification || "未分類").trim(),
      category: String(raw.category || "未分類").trim(),
      correctCount: Number(raw.correctCount || 0),
      nextReviewDate: raw.nextReviewDate || addDays(0),
      difficultyScore: Number(raw.difficultyScore || 2.5),
      createdAt: raw.createdAt || new Date().toISOString(),
      updatedAt: raw.updatedAt || new Date().toISOString(),
    };
  }

  function loadCards() {
    try {
      var parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      state.cards = Array.isArray(parsed) ? parsed.map(normalizeCard).filter(function (card) {
        return card.front && card.back;
      }) : [];
    } catch (error) {
      state.cards = [];
      showMessage("保存データを読み込めませんでした。破損を検知しました。", { type: "error", sticky: true });
    }
  }

  function saveCards() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.cards));
    renderAll();
  }

  function loadActivity() {
    try {
      var parsed = JSON.parse(localStorage.getItem(ACTIVITY_STORAGE) || "{}");
      state.activity = parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
    } catch (error) {
      state.activity = {};
    }
  }

  function saveActivity() {
    localStorage.setItem(ACTIVITY_STORAGE, JSON.stringify(state.activity));
  }

  function recordReviewActivity(isCorrect) {
    var key = formatDateKey(new Date());
    var record = state.activity[key] || {
      reviewed: 0,
      correct: 0,
      wrong: 0,
    };
    record.reviewed += 1;
    if (isCorrect) {
      record.correct += 1;
    } else {
      record.wrong += 1;
    }
    state.activity[key] = record;
    state.selectedActivityDate = key;
    saveActivity();
  }

  function loadAiSettings() {
    try {
      var parsed = JSON.parse(localStorage.getItem(SETTINGS_STORAGE) || "{}");
      state.aiSettings.provider = PROVIDERS[parsed.provider] ? parsed.provider : "anthropic";
      state.aiSettings.keys.anthropic = String(((parsed.keys || {}).anthropic) || localStorage.getItem(API_KEY_STORAGE) || "");
      state.aiSettings.keys.gemini = String(((parsed.keys || {}).gemini) || "");
      state.aiSettings.keys.openai = String(((parsed.keys || {}).openai) || "");
      state.aiSettings.models.anthropic = String(((parsed.models || {}).anthropic) || PROVIDERS.anthropic.defaultModel);
      state.aiSettings.models.gemini = String(((parsed.models || {}).gemini) || PROVIDERS.gemini.defaultModel);
      state.aiSettings.models.openai = String(((parsed.models || {}).openai) || PROVIDERS.openai.defaultModel);
    } catch (error) {
      state.aiSettings.provider = "anthropic";
    }
  }

  function saveAiSettings(persistKeys) {
    var keys = {
      anthropic: state.aiSettings.keys.anthropic,
      gemini: state.aiSettings.keys.gemini,
      openai: state.aiSettings.keys.openai,
    };
    if (persistKeys === false) {
      keys[state.aiSettings.provider] = "";
    }

    localStorage.setItem(SETTINGS_STORAGE, JSON.stringify({
      provider: state.aiSettings.provider,
      keys: keys,
      models: state.aiSettings.models,
    }));
    localStorage.removeItem(API_KEY_STORAGE);
  }

  function updateProviderUi() {
    var provider = state.aiSettings.provider;
    var config = getProviderConfig();
    $("providerSelect").value = provider;
    $("apiKeyLabel").textContent = config.keyLabel;
    $("apiKeyInput").placeholder = config.keyPlaceholder;
    $("apiKeyInput").value = state.aiSettings.keys[provider] || "";
    $("modelInput").value = state.aiSettings.models[provider] || config.defaultModel;
    $("activeProviderLabel").textContent = config.label;
    $("modelOptions").innerHTML = (config.models || []).map(function (model) {
      return '<option value="' + escapeHtml(model) + '"></option>';
    }).join("");
  }

  function showMessage(message, options) {
    options = options || {};
    var node = $("appMessage");
    $("appMessageText").textContent = message;
    node.classList.toggle("is-error", options.type === "error");
    node.classList.toggle("is-sticky", Boolean(options.sticky));
    node.classList.remove("hidden");
    window.clearTimeout(showMessage.timer);
    if (!options.sticky) {
      showMessage.timer = window.setTimeout(function () {
        node.classList.add("hidden");
      }, options.duration || 4200);
    }
  }

  function hideMessage() {
    window.clearTimeout(showMessage.timer);
    $("appMessage").classList.add("hidden");
  }

  function setView(view) {
    document.querySelectorAll("[data-view-panel]").forEach(function (panel) {
      panel.classList.toggle("is-active", panel.dataset.viewPanel === view);
    });
    document.querySelectorAll(".tab-button").forEach(function (button) {
      button.classList.toggle("is-active", button.dataset.view === view);
    });
    if (view === "review") {
      prepareReviewQueue();
    }
  }

  function dueCards() {
    var today = todayStart().getTime();
    return state.cards.filter(function (card) {
      return new Date(card.nextReviewDate).getTime() <= today;
    });
  }

  function uniqueValues(key) {
    return Array.from(new Set(state.cards.map(function (card) {
      return card[key];
    }).filter(Boolean))).sort(function (a, b) {
      return a.localeCompare(b, "ja");
    });
  }

  function renderStats() {
    $("dueCount").textContent = dueCards().length;
    $("totalCount").textContent = state.cards.length;
    $("qualificationCount").textContent = uniqueValues("qualification").length;
  }

  function renderActivity() {
    var todayKey = formatDateKey(new Date());
    var totals = getActivityTotals();
    var today = state.activity[todayKey] || { reviewed: 0, correct: 0, wrong: 0 };
    $("todayReviewed").textContent = today.reviewed + "枚";
    $("totalReviewed").textContent = totals.reviewed + "枚";
    $("overallAccuracy").textContent = totals.reviewed ? Math.round((totals.correct / totals.reviewed) * 100) + "%" : "-";

    var days = buildActivityDays(182);
    $("activityGrid").innerHTML = days.map(function (day) {
      var record = state.activity[day.key] || { reviewed: 0, correct: 0, wrong: 0 };
      var level = getActivityLevel(record.reviewed);
      var label = day.key + " 復習" + record.reviewed + "枚 正解" + record.correct + " 不正解" + record.wrong;
      return '<button class="activity-day' + (day.key === state.selectedActivityDate ? " is-selected" : "") + '" type="button" data-activity-date="' + day.key + '" data-level="' + level + '" aria-label="' + escapeHtml(label) + '" title="' + escapeHtml(label) + '"></button>';
    }).join("");
    renderActivityDetail();
  }

  function renderActivityDetail() {
    var key = state.selectedActivityDate;
    var record = state.activity[key] || { reviewed: 0, correct: 0, wrong: 0 };
    var accuracy = record.reviewed ? Math.round((record.correct / record.reviewed) * 100) + "%" : "-";
    $("activityDetail").textContent = key + " / 復習 " + record.reviewed + "枚 / 正解 " + record.correct + " / 不正解 " + record.wrong + " / 正答率 " + accuracy;
  }

  function getActivityTotals() {
    return Object.keys(state.activity).reduce(function (total, key) {
      var record = state.activity[key] || {};
      total.reviewed += Number(record.reviewed || 0);
      total.correct += Number(record.correct || 0);
      total.wrong += Number(record.wrong || 0);
      return total;
    }, { reviewed: 0, correct: 0, wrong: 0 });
  }

  function buildActivityDays(daysCount) {
    var today = todayStart();
    var start = new Date(today);
    start.setDate(start.getDate() - daysCount + 1);
    start.setDate(start.getDate() - start.getDay());
    var days = [];
    var cursor = new Date(start);
    while (cursor <= today) {
      days.push({
        key: formatDateKey(cursor),
      });
      cursor.setDate(cursor.getDate() + 1);
    }
    return days;
  }

  function getActivityLevel(reviewed) {
    if (reviewed >= 20) return 4;
    if (reviewed >= 10) return 3;
    if (reviewed >= 5) return 2;
    if (reviewed >= 1) return 1;
    return 0;
  }

  function renderDeckList() {
    var deckList = $("deckList");
    var qualifications = uniqueValues("qualification");
    if (!qualifications.length) {
      deckList.innerHTML = '<p class="empty-note">カードがまだありません。カード管理かAI生成から追加できます。</p>';
      return;
    }

    deckList.innerHTML = qualifications.map(function (qualification) {
      var cards = state.cards.filter(function (card) {
        return card.qualification === qualification;
      });
      var due = cards.filter(function (card) {
        return dueCards().some(function (dueCard) {
          return dueCard.id === card.id;
        });
      }).length;
      var categories = Array.from(new Set(cards.map(function (card) {
        return card.category;
      }))).join(" / ");
      return [
        '<article class="deck-item">',
        '  <div>',
        '    <h3 class="deck-title">' + escapeHtml(qualification) + '</h3>',
        '    <p class="deck-meta">' + escapeHtml(categories || "未分類") + '</p>',
        '  </div>',
        '  <p class="deck-count">' + due + " / " + cards.length + " 復習" + '</p>',
        '</article>',
      ].join("");
    }).join("");
  }

  function renderSelectOptions() {
    var qualifications = uniqueValues("qualification");
    var reviewSelect = $("reviewQualification");
    var cardFilter = $("cardFilter");
    var optionHtml = '<option value="">すべて</option>' + qualifications.map(function (value) {
      return '<option value="' + escapeHtml(value) + '">' + escapeHtml(value) + '</option>';
    }).join("");
    var reviewValue = reviewSelect.value;
    var filterValue = cardFilter.value;
    reviewSelect.innerHTML = optionHtml;
    cardFilter.innerHTML = optionHtml;
    reviewSelect.value = qualifications.indexOf(reviewValue) >= 0 ? reviewValue : "";
    cardFilter.value = qualifications.indexOf(filterValue) >= 0 ? filterValue : "";
  }

  function renderCardList() {
    var list = $("cardList");
    var query = $("cardSearch").value.trim().toLowerCase();
    var filter = $("cardFilter").value;
    var cards = state.cards.filter(function (card) {
      var matchesFilter = !filter || card.qualification === filter;
      var haystack = [card.front, card.back, card.qualification, card.category].join(" ").toLowerCase();
      return matchesFilter && (!query || haystack.indexOf(query) >= 0);
    });

    if (!cards.length) {
      list.innerHTML = '<p class="empty-note">表示できるカードがありません。</p>';
      return;
    }

    list.innerHTML = cards.map(function (card) {
      return [
        '<article class="managed-card">',
        '  <div>',
        '    <h3>' + escapeHtml(card.front) + '</h3>',
        '    <p class="managed-meta">' + escapeHtml(card.back) + '</p>',
        '    <p class="managed-meta">' + escapeHtml(card.qualification) + " / " + escapeHtml(card.category) + '</p>',
        '  </div>',
        '  <div class="managed-actions">',
        '    <button class="small-button" type="button" data-edit-card="' + card.id + '">編集</button>',
        '    <button class="small-button" type="button" data-delete-card="' + card.id + '">削除</button>',
        '  </div>',
        '</article>',
      ].join("");
    }).join("");
  }

  function renderAll() {
    renderStats();
    renderActivity();
    renderDeckList();
    renderSelectOptions();
    renderCardList();
  }

  function resetCardForm() {
    $("cardId").value = "";
    $("frontInput").value = "";
    $("backInput").value = "";
    $("qualificationInput").value = "";
    $("categoryInput").value = "";
    $("saveCardButton").textContent = "カードを保存";
  }

  function saveCardFromForm(event) {
    event.preventDefault();
    var id = $("cardId").value;
    var payload = normalizeCard({
      id: id || uid(),
      front: $("frontInput").value,
      back: $("backInput").value,
      qualification: $("qualificationInput").value,
      category: $("categoryInput").value,
      correctCount: id ? findCard(id).correctCount : 0,
      nextReviewDate: id ? findCard(id).nextReviewDate : addDays(0),
      difficultyScore: id ? findCard(id).difficultyScore : 2.5,
      createdAt: id ? findCard(id).createdAt : new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    if (!payload.front || !payload.back) {
      showMessage("表面と裏面は必須です。");
      return;
    }

    if (id) {
      state.cards = state.cards.map(function (card) {
        return card.id === id ? payload : card;
      });
      showMessage("カードを更新しました。");
    } else {
      state.cards.unshift(payload);
      showMessage("カードを追加しました。");
    }

    resetCardForm();
    saveCards();
  }

  function findCard(id) {
    return state.cards.find(function (card) {
      return card.id === id;
    });
  }

  function editCard(id) {
    var card = findCard(id);
    if (!card) return;
    $("cardId").value = card.id;
    $("frontInput").value = card.front;
    $("backInput").value = card.back;
    $("qualificationInput").value = card.qualification;
    $("categoryInput").value = card.category;
    $("saveCardButton").textContent = "更新する";
    setView("manage");
    $("frontInput").focus();
  }

  function deleteCard(id) {
    var card = findCard(id);
    if (!card) return;
    if (!window.confirm("「" + card.front + "」を削除しますか？")) return;
    state.cards = state.cards.filter(function (item) {
      return item.id !== id;
    });
    saveCards();
    showMessage("カードを削除しました。");
  }

  function prepareReviewQueue() {
    var qualification = $("reviewQualification").value;
    state.reviewQueue = dueCards().filter(function (card) {
      return !qualification || card.qualification === qualification;
    }).sort(function (a, b) {
      return new Date(a.nextReviewDate) - new Date(b.nextReviewDate);
    });
    state.reviewIndex = 0;
    state.isBackVisible = false;
    renderReviewCard();
  }

  function renderReviewCard() {
    var empty = $("reviewEmpty");
    var reviewCard = $("reviewCard");
    var actions = $("reviewActions");
    var card = state.reviewQueue[state.reviewIndex];

    if (!card) {
      empty.classList.remove("hidden");
      reviewCard.classList.add("hidden");
      return;
    }

    empty.classList.add("hidden");
    reviewCard.classList.remove("hidden");
    actions.classList.toggle("hidden", !state.isBackVisible);
    $("reviewProgress").textContent = (state.reviewIndex + 1) + " / " + state.reviewQueue.length;
    $("reviewCategory").textContent = card.qualification + " / " + card.category;
    $("cardFaceLabel").textContent = state.isBackVisible ? "裏" : "表";
    $("cardFaceText").textContent = state.isBackVisible ? card.back : card.front;
  }

  function flipReviewCard() {
    if (!state.reviewQueue[state.reviewIndex]) return;
    state.isBackVisible = !state.isBackVisible;
    renderReviewCard();
  }

  function answerReview(isCorrect) {
    var card = state.reviewQueue[state.reviewIndex];
    if (!card) return;
    var stored = findCard(card.id);
    if (!stored) return;

    if (isCorrect) {
      stored.correctCount += 1;
      stored.difficultyScore = Math.max(1, stored.difficultyScore - 0.2);
      stored.nextReviewDate = addDays(nextInterval(stored));
    } else {
      stored.correctCount = 0;
      stored.difficultyScore = Math.min(5, stored.difficultyScore + 0.7);
      stored.nextReviewDate = addDays(1);
    }
    stored.updatedAt = new Date().toISOString();
    recordReviewActivity(isCorrect);
    state.reviewIndex += 1;
    state.isBackVisible = false;
    saveCards();
    renderReviewCard();
  }

  function nextInterval(card) {
    var base = [1, 3, 7, 14, 30, 60][Math.min(card.correctCount - 1, 5)];
    var difficultyPenalty = 1 - ((card.difficultyScore - 2.5) * 0.12);
    return Math.max(1, Math.round(base * difficultyPenalty));
  }

  function updateGenerateCountLabel() {
    $("generateCountLabel").textContent = $("generateCount").value;
  }

  function updateGenerateModeUi() {
    var mode = document.querySelector("input[name='generateMode']:checked").value;
    $("generateCount").disabled = mode === "convert";
    document.querySelector(".count-field").classList.toggle("hidden", mode === "convert");
  }

  async function generateCards(event) {
    event.preventDefault();
    var apiKey = getCurrentApiKey();
    if (!apiKey) {
      showMessage("先に設定で" + getProviderConfig().keyLabel + "を反映してください。", {
        type: "error",
        sticky: true,
      });
      setView("settings");
      return;
    }

    var button = $("generateButton");
    button.disabled = true;
    button.textContent = "生成中";

    try {
      var cards = await requestGeneratedCards(apiKey);
      state.generatedCards = cards;
      renderGeneratedCards();
      showMessage(cards.length + "件の候補を生成しました。");
    } catch (error) {
      showMessage("AI生成に失敗しました: " + error.message, { type: "error", sticky: true });
    } finally {
      button.disabled = false;
      button.textContent = "カード候補を生成";
    }
  }

  function getCurrentApiKey() {
    var provider = state.aiSettings.provider;
    return ($("apiKeyInput").value.trim() || state.aiSettings.keys[provider] || "").trim();
  }

  function getProviderConfig() {
    return PROVIDERS[state.aiSettings.provider] || PROVIDERS.anthropic;
  }

  function getCurrentModel() {
    var provider = state.aiSettings.provider;
    return ($("modelInput").value.trim() || state.aiSettings.models[provider] || getProviderConfig().defaultModel).trim();
  }

  async function requestGeneratedCards(apiKey) {
    var context = getGenerationContext();
    var prompt = buildGenerationPrompt(context);
    var provider = state.aiSettings.provider;
    var items;
    if (provider === "gemini") {
      items = await requestGeminiCards(apiKey, prompt);
    } else if (provider === "openai") {
      items = await requestOpenAiCards(apiKey, prompt);
    } else {
      items = await requestAnthropicCards(apiKey, prompt);
    }

    return items.map(function (item) {
      return normalizeCard({
        front: item.front,
        back: item.back,
        qualification: item.qualification || context.qualification,
        category: item.category || context.category,
        nextReviewDate: addDays(0),
      });
    }).filter(function (card) {
      return card.front && card.back;
    });
  }

  function getGenerationContext() {
    var mode = document.querySelector("input[name='generateMode']:checked").value;
    var qualification = $("generateQualification").value.trim() || "未分類";
    var category = $("generateCategory").value.trim() || "未分類";
    var count = Number($("generateCount").value);
    var userInput = $("generatePrompt").value.trim();
    return {
      mode: mode,
      qualification: qualification,
      category: category,
      count: count,
      userInput: userInput,
    };
  }

  function buildGenerationPrompt(context) {
    var lines = [
      context.mode === "convert"
        ? "次のメモまたは単語リストを、資格勉強用のフラッシュカードに変換してください。必要なら簡潔な意味を補ってください。"
        : "次の指示に従って、資格勉強用のフラッシュカードを作ってください。",
      "",
      "資格: " + context.qualification,
      "既定カテゴリ: " + context.category,
      context.mode === "convert" ? "" : "生成数: " + context.count,
      "",
      "入力:",
      context.userInput,
      "",
      "出力はJSON配列のみ。各要素は front, back, qualification, category を持つこと。",
      "front は単語または短い問い、back は覚えるべき意味を1文・80字以内で書くこと。",
      "qualification は全カードで指定された資格名を使うこと。",
      "category は各カード内容に応じて最も適切な学習カテゴリを付けること。既定カテゴリは迷った場合だけ使うこと。",
    ];

    if (context.mode === "convert") {
      lines.push("入力内の各用語・各項目を原則1枚ずつカード化すること。入力に存在しない用語を水増ししないこと。");
    } else {
      lines.push("指定された生成数に合わせてカードを作ること。");
    }

    return lines.filter(function (line) {
      return line !== "";
    }).join("\n");
  }

  async function requestAnthropicCards(apiKey, prompt) {
    var response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
        "anthropic-dangerous-direct-browser-access": "true",
      },
      body: JSON.stringify({
        model: getCurrentModel(),
        max_tokens: 6000,
        system: "You create flashcards and must call the provided tool with valid structured card data. Do not answer in prose.",
        tools: [
          {
            name: "emit_flashcards",
            description: "Return generated flashcards as structured data.",
            input_schema: getOpenAiCardsSchema(),
          },
        ],
        tool_choice: {
          type: "tool",
          name: "emit_flashcards",
        },
        messages: [
          {
            role: "user",
            content: prompt,
          },
        ],
      }),
    });

    var data = await response.json().catch(function () {
      return null;
    });
    if (!response.ok) {
      throw new Error((data && data.error && data.error.message) || "API error: " + response.status);
    }

    var toolUse = (data.content || []).find(function (block) {
      return block.type === "tool_use" && block.name === "emit_flashcards";
    });
    if (toolUse && toolUse.input) {
      try {
        return normalizeGeneratedPayload(toolUse.input);
      } catch (error) {
        throw new Error("Claudeのtool応答をカード形式として読めませんでした。応答形式: " + describeAnthropicContent(data));
      }
    }

    var text = (data.content || []).filter(function (block) {
      return block.type === "text";
    }).map(function (block) {
      return block.text;
    }).join("\n");

    if (text.trim()) {
      return parseGeneratedJson(text).map(function (item) {
        return item;
      });
    }

    throw new Error("Claudeからカード本文を取得できませんでした。応答形式: " + describeAnthropicContent(data));
  }

  async function requestGeminiCards(apiKey, prompt) {
    var model = encodeURIComponent(getCurrentModel());
    var response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              {
                text: prompt,
              },
            ],
          },
        ],
        generationConfig: {
          responseMimeType: "application/json",
          responseJsonSchema: getCardJsonSchema(),
        },
      }),
    });

    var data = await response.json().catch(function () {
      return null;
    });
    if (!response.ok) {
      throw new Error(getGeminiErrorMessage(data, response.status));
    }

    var parts = (((data || {}).candidates || [])[0] || {}).content;
    var text = ((parts && parts.parts) || []).map(function (part) {
      return part.text || "";
    }).join("\n");
    return parseGeneratedJson(text);
  }

  async function requestOpenAiCards(apiKey, prompt) {
    var response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "authorization": "Bearer " + apiKey,
      },
      body: JSON.stringify({
        model: getCurrentModel(),
        input: prompt,
        max_output_tokens: 6000,
        text: {
          format: {
            type: "json_schema",
            name: "flashcard_cards",
            strict: true,
            schema: getOpenAiCardsSchema(),
          },
        },
      }),
    });

    var data = await response.json().catch(function () {
      return null;
    });
    if (!response.ok) {
      throw new Error(getOpenAiErrorMessage(data, response.status));
    }

    var text = data && data.output_text;
    if (!text && data && Array.isArray(data.output)) {
      text = data.output.map(function (item) {
        return (item.content || []).map(function (part) {
          return part.text || "";
        }).join("");
      }).join("\n");
    }

    return parseGeneratedJson(text || "");
  }

  function getCardJsonSchema() {
    return {
      type: "array",
      minItems: 1,
      items: {
        type: "object",
        properties: {
          front: {
            type: "string",
            description: "カード表面。単語または短い問い。",
          },
          back: {
            type: "string",
            description: "カード裏面。覚えるべき意味や説明。1文・80字以内。",
          },
          qualification: {
            type: "string",
            description: "資格名。",
          },
          category: {
            type: "string",
            description: "学習カテゴリ。",
          },
        },
        required: ["front", "back", "qualification", "category"],
      },
    };
  }

  function getOpenAiCardsSchema() {
    return {
      type: "object",
      additionalProperties: false,
      properties: {
        cards: {
          type: "array",
          items: {
            type: "object",
            additionalProperties: false,
            properties: {
              front: {
                type: "string",
                description: "カード表面。単語または短い問い。",
              },
              back: {
                type: "string",
                description: "カード裏面。覚えるべき意味や説明。1文・80字以内。",
              },
              qualification: {
                type: "string",
                description: "資格名。",
              },
              category: {
                type: "string",
                description: "学習カテゴリ。",
              },
            },
            required: ["front", "back", "qualification", "category"],
          },
        },
      },
      required: ["cards"],
    };
  }

  function getGeminiErrorMessage(data, status) {
    return (data && data.error && data.error.message) || "API error: " + status;
  }

  function getOpenAiErrorMessage(data, status) {
    return (data && data.error && data.error.message) || "API error: " + status;
  }

  function describeAnthropicContent(data) {
    var contentTypes = ((data && data.content) || []).map(function (block) {
      return block.type + (block.name ? ":" + block.name : "");
    }).join(", ");
    return [
      "stop_reason=" + ((data && data.stop_reason) || "不明"),
      "content=" + (contentTypes || "空"),
    ].join(" / ");
  }

  function parseGeneratedJson(text) {
    var cleaned = String(text || "").trim()
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();
    try {
      return normalizeGeneratedPayload(JSON.parse(cleaned));
    } catch (error) {
      var candidates = extractJsonCandidates(cleaned);
      for (var i = 0; i < candidates.length; i += 1) {
        try {
          return normalizeGeneratedPayload(JSON.parse(candidates[i]));
        } catch (innerError) {
          // Try the next candidate.
        }
      }
    }
    var preview = cleaned.slice(0, 120).replace(/\s+/g, " ");
    throw new Error("モデルがカード形式のJSONを返しませんでした。" + (preview ? " 返答冒頭: " + preview : ""));
  }

  function normalizeGeneratedPayload(payload) {
    if (Array.isArray(payload)) return payload;
    if (typeof payload === "string") return normalizeGeneratedPayload(JSON.parse(payload));
    if (payload && Array.isArray(payload.cards)) return payload.cards;
    if (payload && payload.front && payload.back) return [payload];
    throw new Error("Unsupported generated payload");
  }

  function extractJsonCandidates(text) {
    var candidates = [];
    var arrayStart = text.indexOf("[");
    var arrayEnd = text.lastIndexOf("]");
    if (arrayStart >= 0 && arrayEnd > arrayStart) {
      candidates.push(text.slice(arrayStart, arrayEnd + 1));
    }

    var objectStart = text.indexOf("{");
    var objectEnd = text.lastIndexOf("}");
    if (objectStart >= 0 && objectEnd > objectStart) {
      candidates.push(text.slice(objectStart, objectEnd + 1));
    }

    return candidates;
  }

  function renderGeneratedCards() {
    var list = $("generatedList");
    $("addGeneratedCards").disabled = state.generatedCards.length === 0;
    if (!state.generatedCards.length) {
      list.innerHTML = '<p class="empty-note">まだ候補はありません。</p>';
      return;
    }

    list.innerHTML = state.generatedCards.map(function (card, index) {
      return [
        '<label class="generated-card">',
        '  <input type="checkbox" data-generated-index="' + index + '" checked>',
        '  <span>',
        '    <strong>' + escapeHtml(card.front) + '</strong>',
        '    <p>' + escapeHtml(card.back) + '</p>',
        '    <p>' + escapeHtml(card.qualification) + " / " + escapeHtml(card.category) + '</p>',
        '  </span>',
        '</label>',
      ].join("");
    }).join("");
  }

  function addGeneratedCards() {
    var selected = Array.from(document.querySelectorAll("[data-generated-index]:checked")).map(function (input) {
      return state.generatedCards[Number(input.dataset.generatedIndex)];
    }).filter(Boolean);
    if (!selected.length) {
      showMessage("追加する候補が選択されていません。");
      return;
    }
    state.cards = selected.concat(state.cards);
    state.generatedCards = [];
    saveCards();
    renderGeneratedCards();
    showMessage(selected.length + "件のカードを追加しました。");
  }

  function saveApiKey(event) {
    event.preventDefault();
    var provider = state.aiSettings.provider;
    var key = $("apiKeyInput").value.trim();
    var model = $("modelInput").value.trim() || getProviderConfig().defaultModel;
    state.aiSettings.models[provider] = model;
    if ($("rememberApiKey").checked && key) {
      state.aiSettings.keys[provider] = key;
      saveAiSettings();
      showMessage(getProviderConfig().label + "の設定を保存しました。");
    } else {
      state.aiSettings.keys[provider] = key;
      saveAiSettings(false);
      showMessage(getProviderConfig().label + "の設定をこのセッションに反映しました。");
    }
    updateProviderUi();
  }

  function exportData() {
    var payload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      cards: state.cards,
    };
    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    var url = URL.createObjectURL(blob);
    var link = document.createElement("a");
    link.href = url;
    link.download = "flashcards-" + todayStart().toISOString().slice(0, 10) + ".json";
    link.click();
    URL.revokeObjectURL(url);
  }

  function importData(event) {
    var file = event.target.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var parsed = JSON.parse(String(reader.result));
        var cards = Array.isArray(parsed) ? parsed : parsed.cards;
        if (!Array.isArray(cards)) throw new Error("cards配列がありません。");
        state.cards = cards.map(normalizeCard).filter(function (card) {
          return card.front && card.back;
        });
        saveCards();
        showMessage("インポートしました。");
      } catch (error) {
        showMessage("インポートに失敗しました: " + error.message);
      } finally {
        event.target.value = "";
      }
    };
    reader.readAsText(file);
  }

  function clearData() {
    if (!state.cards.length) return;
    if (!window.confirm("全カードを削除しますか？この操作は元に戻せません。")) return;
    state.cards = [];
    saveCards();
    prepareReviewQueue();
    showMessage("全カードを削除しました。");
  }

  function escapeHtml(value) {
    return String(value || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function bindEvents() {
    document.querySelectorAll(".tab-button").forEach(function (button) {
      button.addEventListener("click", function () {
        setView(button.dataset.view);
      });
    });
    document.querySelectorAll("[data-jump-view]").forEach(function (button) {
      button.addEventListener("click", function () {
        setView(button.dataset.jumpView);
      });
    });
    $("startDueReview").addEventListener("click", function () {
      setView("review");
    });
    $("cardForm").addEventListener("submit", saveCardFromForm);
    $("resetCardForm").addEventListener("click", resetCardForm);
    $("cardSearch").addEventListener("input", renderCardList);
    $("cardFilter").addEventListener("change", renderCardList);
    $("cardList").addEventListener("click", function (event) {
      var edit = event.target.closest("[data-edit-card]");
      var del = event.target.closest("[data-delete-card]");
      if (edit) editCard(edit.dataset.editCard);
      if (del) deleteCard(del.dataset.deleteCard);
    });
    $("reviewQualification").addEventListener("change", prepareReviewQueue);
    $("reloadReview").addEventListener("click", prepareReviewQueue);
    $("flipCard").addEventListener("click", flipReviewCard);
    $("markCorrect").addEventListener("click", function () {
      answerReview(true);
    });
    $("markWrong").addEventListener("click", function () {
      answerReview(false);
    });
    $("generateCount").addEventListener("input", updateGenerateCountLabel);
    document.querySelectorAll("input[name='generateMode']").forEach(function (input) {
      input.addEventListener("change", updateGenerateModeUi);
    });
    $("generatorForm").addEventListener("submit", generateCards);
    $("addGeneratedCards").addEventListener("click", addGeneratedCards);
    $("apiKeyForm").addEventListener("submit", saveApiKey);
    $("exportData").addEventListener("click", exportData);
    $("importData").addEventListener("change", importData);
    $("clearData").addEventListener("click", clearData);
    $("activityGrid").addEventListener("click", function (event) {
      var button = event.target.closest("[data-activity-date]");
      if (!button) return;
      state.selectedActivityDate = button.dataset.activityDate;
      renderActivity();
    });
    $("providerSelect").addEventListener("change", function () {
      state.aiSettings.provider = $("providerSelect").value;
      saveAiSettings();
      updateProviderUi();
    });
    $("appMessageClose").addEventListener("click", hideMessage);
  }

  function initPage() {
    loadAiSettings();
    loadCards();
    loadActivity();
    bindEvents();
    updateProviderUi();
    updateGenerateCountLabel();
    updateGenerateModeUi();
    renderAll();
    prepareReviewQueue();
  }

  onReady(initPage);
})();
