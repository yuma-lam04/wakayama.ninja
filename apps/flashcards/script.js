(function () {
  "use strict";

  var STORAGE_KEY = "wakayamaFlashcards.cards.v1";
  var API_KEY_STORAGE = "wakayamaFlashcards.anthropicKey.v1";
  var MODEL = "claude-sonnet-4-6";
  var state = {
    cards: [],
    reviewQueue: [],
    reviewIndex: 0,
    isBackVisible: false,
    generatedCards: [],
    apiKey: "",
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
      showMessage("保存データを読み込めませんでした。破損を検知しました。");
    }
  }

  function saveCards() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.cards));
    renderAll();
  }

  function showMessage(message) {
    var node = $("appMessage");
    node.textContent = message;
    node.classList.remove("hidden");
    window.clearTimeout(showMessage.timer);
    showMessage.timer = window.setTimeout(function () {
      node.classList.add("hidden");
    }, 4200);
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

  async function generateCards(event) {
    event.preventDefault();
    var apiKey = getCurrentApiKey();
    if (!apiKey) {
      showMessage("先に設定でAnthropic APIキーを反映してください。");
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
      showMessage("AI生成に失敗しました: " + error.message);
    } finally {
      button.disabled = false;
      button.textContent = "カード候補を生成";
    }
  }

  function getCurrentApiKey() {
    return ($("apiKeyInput").value.trim() || state.apiKey || "").trim();
  }

  async function requestGeneratedCards(apiKey) {
    var mode = document.querySelector("input[name='generateMode']:checked").value;
    var qualification = $("generateQualification").value.trim() || "未分類";
    var category = $("generateCategory").value.trim() || "未分類";
    var count = Number($("generateCount").value);
    var userInput = $("generatePrompt").value.trim();
    var task = mode === "convert"
      ? "次のメモまたは単語リストを、資格勉強用のフラッシュカードに変換してください。必要なら簡潔な意味を補ってください。"
      : "次の指示に従って、資格勉強用のフラッシュカードを作ってください。";

    var prompt = [
      task,
      "",
      "資格: " + qualification,
      "カテゴリ: " + category,
      "生成数: " + count,
      "",
      "入力:",
      userInput,
      "",
      "出力はJSON配列のみ。各要素は front, back, qualification, category を持つこと。",
      "front は単語または短い問い、back は覚えるべき意味を2文以内で書くこと。",
    ].join("\n");

    var response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
        "anthropic-dangerous-direct-browser-access": "true",
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 2400,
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

    var text = (data.content || []).filter(function (block) {
      return block.type === "text";
    }).map(function (block) {
      return block.text;
    }).join("\n");

    return parseGeneratedJson(text).map(function (item) {
      return normalizeCard({
        front: item.front,
        back: item.back,
        qualification: item.qualification || qualification,
        category: item.category || category,
        nextReviewDate: addDays(0),
      });
    }).filter(function (card) {
      return card.front && card.back;
    });
  }

  function parseGeneratedJson(text) {
    var cleaned = text.trim().replace(/^```(?:json)?/i, "").replace(/```$/i, "").trim();
    try {
      var parsed = JSON.parse(cleaned);
      if (Array.isArray(parsed)) return parsed;
    } catch (error) {
      var start = cleaned.indexOf("[");
      var end = cleaned.lastIndexOf("]");
      if (start >= 0 && end > start) {
        var sliced = cleaned.slice(start, end + 1);
        var fallback = JSON.parse(sliced);
        if (Array.isArray(fallback)) return fallback;
      }
    }
    throw new Error("JSON配列を読み取れませんでした。");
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
    var key = $("apiKeyInput").value.trim();
    state.apiKey = key;
    if ($("rememberApiKey").checked && key) {
      localStorage.setItem(API_KEY_STORAGE, key);
      showMessage("APIキーを保存しました。");
    } else {
      localStorage.removeItem(API_KEY_STORAGE);
      showMessage("APIキーをこのセッションに反映しました。");
    }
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
    $("generatorForm").addEventListener("submit", generateCards);
    $("addGeneratedCards").addEventListener("click", addGeneratedCards);
    $("apiKeyForm").addEventListener("submit", saveApiKey);
    $("exportData").addEventListener("click", exportData);
    $("importData").addEventListener("change", importData);
    $("clearData").addEventListener("click", clearData);
  }

  function initPage() {
    state.apiKey = localStorage.getItem(API_KEY_STORAGE) || "";
    $("apiKeyInput").value = state.apiKey;
    loadCards();
    bindEvents();
    updateGenerateCountLabel();
    renderAll();
    prepareReviewQueue();
  }

  onReady(initPage);
})();
