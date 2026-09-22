function todayInJapan() {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: "Asia/Tokyo", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

const initialToday = todayInJapan();
const state = {
  year: Number(initialToday.slice(0, 4)),
  month: Number(initialToday.slice(5, 7)),
  today: initialToday,
  payload: null,
  selectedKey: "",
  requestId: 0,
};

function monthKey(year, month) {
  return `${year}-${String(month).padStart(2, "0")}`;
}

function moveMonth(offset) {
  const date = new Date(state.year, state.month - 1 + offset, 1);
  state.year = date.getFullYear();
  state.month = date.getMonth() + 1;
  loadCalendar();
}

function formatDuration(totalSeconds) {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  if (hours > 0) return `${hours}時間${minutes}分`;
  return `${minutes}分`;
}

function createCalendarDay(day, row, isToday = false) {
  const item = document.createElement("li");
  const number = document.createElement("span");
  const visual = document.createElement("span");
  const duck = document.createElement("img");
  const status = document.createElement("span");
  const detail = document.createElement("span");
  item.className = "calendar-day";
  number.className = "day-number";
  visual.className = "duck-visual";
  duck.className = "duck-icon";
  status.className = "day-status";
  detail.className = "day-detail";
  number.textContent = String(day);
  duck.src = "duck.svg";
  duck.alt = "";
  duck.width = 335;
  duck.height = 350;
  status.setAttribute("aria-hidden", "true");

  if (!row) {
    duck.src = isToday ? "duck.svg" : "duck-sleep.svg";
    item.classList.add("undecided");
    status.hidden = true;
    detail.textContent = isToday ? "判定待ち" : "未判定";
    item.setAttribute("aria-label", `${day}日、あひるは${detail.textContent}`);
  } else {
    duck.src = row.rescued ? "duck-smile.svg" : "duck.svg";
    const probability = `${(row.rescue_probability * 100).toFixed(1)}%`;
    item.classList.add(row.rescued ? "rescued" : "failed");
    if (!row.reported) item.classList.add("no-report");
    status.textContent = row.rescued ? "○" : "×";
    detail.textContent = row.reported
      ? `${row.rescued ? "救出成功" : "救出失敗"}\n${formatDuration(row.total_seconds)}\n救出率 ${probability}`
      : "報告なし\n救出失敗";
    item.setAttribute(
      "aria-label",
      row.reported
        ? `${day}日、${row.rescued ? "救出" : "救出失敗"}、勉強時間${formatDuration(row.total_seconds)}、救出率${probability}`
        : `${day}日、報告なし、救出失敗`,
    );
  }

  visual.append(duck, status);
  item.append(number, visual, detail);
  return item;
}

function renderParticipantOptions(users) {
  const row = document.getElementById("participantRow");
  const select = document.getElementById("participantSelect");
  select.replaceChildren();
  users.forEach((user) => {
    const option = document.createElement("option");
    option.value = user.key;
    option.textContent = user.display_name;
    select.appendChild(option);
  });
  if (!users.some((user) => user.key === state.selectedKey)) {
    state.selectedKey = users[0].key;
  }
  select.value = state.selectedKey;
  row.hidden = users.length < 2;
}

function renderCalendar() {
  const payload = state.payload;
  const user = payload?.users.find((candidate) => candidate.key === state.selectedKey) || payload?.users[0];
  const year = payload?.year ?? state.year;
  const month = payload?.month ?? state.month;
  const rows = new Map((user?.days ?? []).map((day) => [day.date, day]));
  const today = todayInJapan();
  const grid = document.getElementById("calendarGrid");
  const firstWeekday = new Date(year, month - 1, 1).getDay();
  const lastDay = new Date(year, month, 0).getDate();
  let rescued = 0;
  let failed = 0;
  let noReport = 0;
  let totalSeconds = 0;
  grid.replaceChildren();

  for (let index = 0; index < firstWeekday; index += 1) {
    const empty = document.createElement("li");
    empty.className = "calendar-day is-empty";
    empty.setAttribute("aria-hidden", "true");
    grid.appendChild(empty);
  }

  for (let day = 1; day <= lastDay; day += 1) {
    const date = `${monthKey(year, month)}-${String(day).padStart(2, "0")}`;
    const row = rows.get(date);
    if (row) {
      totalSeconds += row.total_seconds;
      if (row.rescued) rescued += 1;
      else failed += 1;
      if (!row.reported) noReport += 1;
    }
    grid.appendChild(createCalendarDay(day, row, date === today));
  }

  document.getElementById("rescuedCount").textContent = `${rescued}日`;
  document.getElementById("failedCount").textContent = `${failed}日`;
  document.getElementById("noReportCount").textContent = `${noReport}日`;
  document.getElementById("studyTime").textContent = formatDuration(totalSeconds);
  document.getElementById("updatedAt").textContent = payload
    ? `最終更新: ${new Date(payload.generated_at).toLocaleString("ja-JP")}`
    : "";
  document.getElementById("calendarShell").hidden = false;
  document.getElementById("calendarSummary").hidden = !payload;
}

async function loadCalendar() {
  // 古い月の応答が現在の表示を上書きしないよう、取得ごとに番号を付ける。
  const requestId = ++state.requestId;
  const label = document.getElementById("monthLabel");
  const status = document.getElementById("statusMessage");
  const shell = document.getElementById("calendarShell");
  const summary = document.getElementById("calendarSummary");
  const targetMonth = monthKey(state.year, state.month);
  label.textContent = `${state.year}年${state.month}月`;
  status.hidden = false;
  status.textContent = "カレンダーを読み込んでいます。";
  shell.hidden = true;
  summary.hidden = true;
  document.getElementById("participantRow").hidden = true;

  try {
    const response = await fetch(`/api/duck-calendar?month=${encodeURIComponent(targetMonth)}`, {
      headers: { accept: "application/json" },
    });
    if (requestId !== state.requestId) return;
    if (response.status === 404) {
      state.payload = null;
      document.getElementById("participantRow").hidden = true;
      if (targetMonth >= todayInJapan().slice(0, 7)) {
        renderCalendar();
        status.hidden = true;
        return;
      }
      status.textContent = `${state.year}年${state.month}月の記録はまだありません。`;
      return;
    }
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const payload = await response.json();
    if (requestId !== state.requestId) return;
    if (!payload || !Array.isArray(payload.users) || payload.users.length === 0) {
      throw new Error("calendar payload is empty");
    }
    state.payload = payload;
    renderParticipantOptions(payload.users);
    renderCalendar();
    status.hidden = true;
  } catch (error) {
    if (requestId !== state.requestId) return;
    console.error("Failed to load duck calendar", error);
    status.textContent = "カレンダーを読み込めませんでした。時間をおいて再度お試しください。";
  }
}

function refreshOnDateChange() {
  const today = todayInJapan();
  if (today === state.today) return;
  state.today = today;
  loadCalendar();
}

function initPage() {
  document.getElementById("previousMonth").addEventListener("click", () => moveMonth(-1));
  document.getElementById("nextMonth").addEventListener("click", () => moveMonth(1));
  document.getElementById("participantSelect").addEventListener("change", (event) => {
    state.selectedKey = event.target.value;
    renderCalendar();
  });
  loadCalendar();
  setInterval(refreshOnDateChange, 60_000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) refreshOnDateChange();
  });
}

onReady(initPage);
