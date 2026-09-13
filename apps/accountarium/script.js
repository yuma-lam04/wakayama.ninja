const GENRES = {
  it: {
    label: "IT系",
    type: "DIGITAL SERVICE",
    places: ["紀州夜更かし", "湯浅信号", "熊野雲上", "南紀記録", "港町演算"],
    subjects: ["クラウド", "接続", "記録", "演算", "通知"],
    endings: ["ラボ", "ネットワーク", "基盤室", "サービスデスク", "技術連絡所"],
    templates: ["{place}{subject}{ending}", "{place}の{subject}{ending}", "{subject}処理 {place}{ending}"],
    descriptions: [
      "日々の記録と小さな通知を、静かに預かるための架空サービスです。",
      "必要な接続だけを、必要な時間だけ扱うことを掲げる架空の技術窓口です。",
      "まだ名前のない仕事を整えるための、会員制の架空基盤です。",
    ],
    guides: ["利用者IDを発行します", "登録後に案内をお送りします", "個別の利用枠を準備します"],
    flows: ["メールアドレスから開始", "短い入力フォーム", "確認画面つき"],
    themes: [
      { accent: "#256A8A", soft: "#E3F2F8", logo: "logo-grid" },
      { accent: "#40704F", soft: "#E8F0EA", logo: "logo-bars" },
      { accent: "#5B6475", soft: "#EEF0F4", logo: "logo-grid" },
    ],
  },
  finance: {
    label: "金融系",
    type: "MEMBERSHIP DESK",
    places: ["紀州月見", "白浜深夜", "熊野遠回り", "湯浅小舟", "紀ノ川余白"],
    subjects: ["積立", "暮らし", "会計", "循環", "手元"],
    endings: ["会員窓口", "相談室", "記帳会", "積立案内所", "利用者会"],
    templates: ["{place}{subject}{ending}", "{place}の{subject}{ending}", "{subject}のための{place}{ending}"],
    descriptions: [
      "毎月の小さな予定を、少しだけ丁寧に扱うという架空の会員窓口です。",
      "数字を見る時間を落ち着かせるために作られた、架空の利用者会です。",
      "遠い予定を近くに置いておくための、会員制の架空相談室です。",
    ],
    guides: ["利用者番号を準備します", "登録内容を確認します", "会員向けの案内を発行します"],
    flows: ["同意してから入力", "確認画面を経由", "利用者番号を発行"],
    themes: [
      { accent: "#7A5C33", soft: "#F7F0E5", logo: "logo-seal" },
      { accent: "#4A6A60", soft: "#EAF1EE", logo: "logo-bars" },
      { accent: "#6A566E", soft: "#F2EDF3", logo: "logo-seal" },
    ],
  },
  public: {
    label: "公的機関風",
    type: "PUBLIC-STYLE OFFICE",
    places: ["月面紀州", "白浜午前二時", "熊野架空線", "港町未明", "紀ノ川雲上"],
    subjects: ["利用", "記録", "案内", "連絡", "手続き"],
    endings: ["運営事務局", "管理機構", "利用者窓口", "手続き室", "案内センター"],
    templates: ["{place}{subject}{ending}", "{place} {subject}{ending}", "{place}の{subject}{ending}"],
    descriptions: [
      "存在しない手続きのために、丁寧な案内だけを用意する架空の事務局です。",
      "利用者への連絡を、過不足なく届けることを目指す架空の案内窓口です。",
      "少し不思議な会員手続きを受け付ける、架空の管理機構です。",
    ],
    guides: ["利用申請を受け付けます", "受付番号をお渡しします", "確認のご案内を送ります"],
    flows: ["申請内容を確認", "受付の後に認証", "段階ごとの案内"],
    themes: [
      { accent: "#52667B", soft: "#EBEFF3", logo: "logo-seal" },
      { accent: "#6C6652", soft: "#F2F0E9", logo: "logo-bars" },
      { accent: "#6D5B5B", soft: "#F4EEEE", logo: "logo-seal" },
    ],
  },
};

const genreKeys = Object.keys(GENRES);

function randomIndex(length) {
  if (window.crypto?.getRandomValues) {
    const values = new Uint32Array(1);
    window.crypto.getRandomValues(values);
    return values[0] % length;
  }
  return Math.floor(Math.random() * length);
}

function choose(values) {
  return values[randomIndex(values.length)];
}

function selectedGenre() {
  const value = document.querySelector('input[name="genre"]:checked')?.value || "random";
  return value === "random" ? choose(genreKeys) : value;
}

function renderTemplate(template, values) {
  return template.replace(/\{(place|subject|ending)\}/g, (_, key) => values[key]);
}

function buildService() {
  const key = selectedGenre();
  const genre = GENRES[key];
  const values = {
    place: choose(genre.places),
    subject: choose(genre.subjects),
    ending: choose(genre.endings),
  };

  return {
    genre: key,
    type: genre.type,
    name: renderTemplate(choose(genre.templates), values),
    description: choose(genre.descriptions),
    guide: choose(genre.guides),
    flow: choose(genre.flows),
    theme: choose(genre.themes),
  };
}

function renderService(service) {
  const card = document.getElementById("serviceCard");
  const logo = document.getElementById("serviceLogo");
  document.getElementById("genreLabel").textContent = GENRES[service.genre]?.label || "架空サービス";
  document.getElementById("serviceType").textContent = service.type;
  document.getElementById("serviceName").textContent = service.name;
  document.getElementById("serviceDescription").textContent = service.description;
  document.getElementById("serviceGuide").textContent = service.guide;
  document.getElementById("serviceFlow").textContent = service.flow;
  card.style.setProperty("--service-accent", service.theme.accent);
  card.style.setProperty("--service-soft", service.theme.soft);
  logo.className = `service-logo ${service.theme.logo}`;
  document.getElementById("selectionMessage").hidden = true;
}

let currentService;
let saveRequestId;
let savedServiceId;
let turnstileToken;

function generateService() {
  saveRequestId = undefined;
  currentService = buildService();
  renderService(currentService);
}

async function saveService() {
  const button = document.getElementById("selectButton");
  const message = document.getElementById("selectionMessage");
  button.disabled = true;
  message.hidden = false;
  message.textContent = "サービスを保存しています。";

  try {
    saveRequestId ||= window.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    const response = await fetch("/api/accountarium/services", {
      method: "POST",
      headers: { "content-type": "application/json", "x-accountarium-request-id": saveRequestId },
      body: JSON.stringify(currentService),
    });
    const result = await response.json();
    if (!response.ok || typeof result.url !== "string") throw new Error(result.error || "保存に失敗しました。");
    window.location.assign(result.url);
  } catch (error) {
    message.textContent = error instanceof Error ? `保存できませんでした: ${error.message}` : "保存できませんでした。";
    button.disabled = false;
  }
}

async function loadSavedService(id) {
  const response = await fetch(`/api/accountarium/services/${id}`);
  if (!response.ok) throw new Error("保存済みサービスが見つかりませんでした。");
  currentService = await response.json();
  renderService(currentService);
  document.getElementById("generatorSection").hidden = true;
  document.getElementById("selectButton").hidden = true;
  document.getElementById("savedServiceLink").hidden = false;
  const message = document.getElementById("selectionMessage");
  message.textContent = "このサービスは保存されています。会員登録は次の段階で追加します。";
  message.hidden = false;
  savedServiceId = id;
  document.getElementById("authPanel").hidden = false;
  const codeMode = (currentService.registration?.verification || "link") === "code";
  setupTurnstile(currentService.registration);
  document.getElementById("codeForm").hidden = !codeMode;
  document.getElementById("authHeading").textContent = codeMode ? "会員申請" : "会員登録";
  await loadSession();
  const token = new URLSearchParams(window.location.hash.slice(1)).get("confirm");
  if (token) await confirmRegistration(token);
}

function setupTurnstile(registration) {
  const container = document.getElementById("turnstileWidget");
  if (!registration?.captcha || !registration.turnstileSiteKey) return;
  container.hidden = false;
  const render = () => window.turnstile.render(container, {
    sitekey: registration.turnstileSiteKey, size: "flexible", action: "accountarium_signup",
    callback: (token) => { turnstileToken = token; },
    "expired-callback": () => { turnstileToken = undefined; },
  });
  if (window.turnstile) render();
  else {
    const script = document.createElement("script");
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.async = true;
    script.onload = render;
    document.head.append(script);
  }
}

function authEndpoint(action) {
  return `/api/accountarium/services/${savedServiceId}/${action}`;
}

function setAuthStatus(message) {
  document.getElementById("authStatus").textContent = message;
}

async function authRequest(action, options = {}) {
  const response = await fetch(authEndpoint(action), { credentials: "same-origin", ...options });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "処理できませんでした。");
  return result;
}

function showMember(session) {
  document.getElementById("authForms").hidden = true;
  document.getElementById("memberPanel").hidden = false;
  document.getElementById("memberNumber").textContent = session.memberNumber;
}

function showForms() {
  document.getElementById("authForms").hidden = false;
  document.getElementById("memberPanel").hidden = true;
}

async function loadSession() {
  const session = await authRequest("session");
  if (session.signedIn) showMember(session);
  else showForms();
}

async function confirmRegistration(token, email) {
  try {
    const result = await authRequest("confirm", {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ token, email }),
    });
    window.history.replaceState(null, "", window.location.pathname);
    showMember(result);
    setAuthStatus("メールアドレスを確認し、登録が完了しました。");
  } catch (error) {
    setAuthStatus(error instanceof Error ? error.message : "確認できませんでした。");
  }
}

function submitCode(event) {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  confirmRegistration(form.get("code"), form.get("email"));
}

async function submitSignup(event) {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  try {
    const result = await authRequest("signup", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({
        email: form.get("email"), password: form.get("password"), passwordConfirmation: form.get("passwordConfirmation"), agreed: form.get("agreed") === "on", turnstileToken,
      }),
    });
    setAuthStatus(result.message);
  } catch (error) {
    setAuthStatus(error instanceof Error ? error.message : "登録を開始できませんでした。");
  }
}

async function submitLogin(event) {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  try {
    const result = await authRequest("login", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: form.get("email"), password: form.get("password") }),
    });
    showMember(result);
    setAuthStatus("ログインしました。");
  } catch (error) {
    setAuthStatus(error instanceof Error ? "メールアドレスまたはパスワードを確認してください。" : "ログインできませんでした。");
  }
}

async function resendVerification() {
  const email = new FormData(document.getElementById("loginForm")).get("email");
  try {
    const result = await authRequest("resend", {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email }),
    });
    setAuthStatus(result.message);
  } catch (error) {
    setAuthStatus(error instanceof Error ? error.message : "再送できませんでした。");
  }
}

async function logout() {
  await authRequest("logout", { method: "POST" });
  showForms();
  setAuthStatus("ログアウトしました。");
}

async function deleteAccount() {
  if (!window.confirm("このサービスでの登録情報を削除します。続けますか？")) return;
  try {
    await authRequest("account", { method: "DELETE" });
    showForms();
    setAuthStatus("このサービスから退会しました。");
  } catch (error) {
    setAuthStatus(error instanceof Error ? error.message : "退会できませんでした。");
  }
}

function initAuthControls() {
  document.getElementById("signupForm").addEventListener("submit", submitSignup);
  document.getElementById("loginForm").addEventListener("submit", submitLogin);
  document.getElementById("resendButton").addEventListener("click", resendVerification);
  document.getElementById("logoutButton").addEventListener("click", logout);
  document.getElementById("deleteAccountButton").addEventListener("click", deleteAccount);
  document.getElementById("codeForm").addEventListener("submit", submitCode);
}

function initAccountarium() {
  initAuthControls();
  document.getElementById("generateButton")?.addEventListener("click", generateService);
  document.getElementById("selectButton")?.addEventListener("click", saveService);
  const savedRoute = /^\/accountarium\/s\/([abcdefghjkmnpqrstuvwxyz23456789]{12})\/?$/.exec(window.location.pathname);
  if (savedRoute) {
    loadSavedService(savedRoute[1]).catch((error) => {
      const message = document.getElementById("selectionMessage");
      message.textContent = error instanceof Error ? error.message : "保存済みサービスを読み込めませんでした。";
      message.hidden = false;
    });
    return;
  }
  generateService();
}

onReady(initAccountarium);
