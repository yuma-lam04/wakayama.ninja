(function () {
  "use strict";

  // ============================
  // グローバルナビ（ハンバーガーメニュー）
  // ============================

  function initGlobalNav() {
    var nav = document.getElementById("globalNav");
    var toggle = document.getElementById("navToggle");
    var overlay = document.getElementById("navOverlay");
    var close = document.getElementById("navClose");

    if (!toggle || !overlay) return;

    toggle.addEventListener("click", function () {
      nav.classList.add("is-open");
      overlay.classList.add("is-open");
    });

    close.addEventListener("click", function () {
      nav.classList.remove("is-open");
      overlay.classList.remove("is-open");
    });

    overlay.addEventListener("click", function (e) {
      if (e.target === overlay) {
        nav.classList.remove("is-open");
        overlay.classList.remove("is-open");
      }
    });
  }

  // ============================
  // データ定義
  // ============================

  // パンダが1頭もいなくなった日（最後の4頭が中国へ返還）
  const LAST_DEPARTURE = new Date("2025-06-28");

  // アドベンチャーワールドに初めてパンダが来た日
  // 1988年の辰辰・慶慶は短期借用（約4ヶ月）なので、
  // 常設飼育の起点は1994年の永明・蓉浜来園とする
  const FIRST_ARRIVAL = new Date("1994-09-06");

  // 現在のパンダ数
  const CURRENT_COUNT = 0;

  // 歴代パンダデータ
  var pandas = [
    {
      name: "辰辰",
      reading: "シンシン",
      sex: "male",
      born: null,
      arrivedAW: "1988-09-19",
      leftAW: "1989-01-10",
      status: "短期借用・帰国",
      note: "初めてAWに来たパンダ。慶慶と共に約4ヶ月滞在。",
    },
    {
      name: "慶慶",
      reading: "ケイケイ",
      sex: "female",
      born: null,
      arrivedAW: "1988-09-19",
      leftAW: "1989-01-10",
      status: "短期借用・帰国",
      note: "辰辰と共に来園。",
    },
    {
      name: "蓉浜",
      reading: "ヨウヒン",
      sex: "female",
      born: "1992-09-04",
      birthplace: "成都動物園",
      arrivedAW: "1994-09-06",
      leftAW: null,
      died: "1997-07-17",
      status: "永眠",
      note: "永明と共に来園。名前は成都の「蓉」と白浜の「浜」から。",
    },
    {
      name: "永明",
      reading: "エイメイ",
      sex: "male",
      born: "1992-09-14",
      birthplace: "北京動物園",
      arrivedAW: "1994-09-06",
      leftAW: "2023-02-22",
      died: "2025-01-25",
      status: "永眠",
      note: "浜家の大黒柱。16頭の父。自然交配では世界最高齢記録を更新し続けた偉大なお父さん。",
    },
    {
      name: "梅梅",
      reading: "メイメイ",
      sex: "female",
      born: "1994-08-31",
      birthplace: "成都大熊猫繁育研究基地",
      arrivedAW: "2000-07-07",
      leftAW: null,
      died: "2008-10-15",
      status: "永眠",
      note: "飼育下で世界初、双子を自力で育てたお母さん。永明との間に6頭。",
    },
    {
      name: "良浜",
      reading: "ラウヒン",
      sex: "female",
      born: "2000-09-06",
      birthplace: "AW生まれ",
      bornAW: true,
      arrivedAW: null,
      leftAW: "2025-06-28",
      status: "中国へ",
      note: "梅梅の娘でAW初の赤ちゃん。永明との間に10頭を出産した偉大なお母さん。",
      parents: "父:哈蘭 母:梅梅",
    },
    {
      name: "雄浜",
      reading: "ユウヒン",
      sex: "male",
      born: "2001-12-17",
      birthplace: "AW生まれ",
      bornAW: true,
      leftAW: "2004-06-21",
      status: "中国へ",
      note: "永明と梅梅の第1子。AWで生まれた初の赤ちゃんパンダ。",
      parents: "父:永明 母:梅梅",
    },
    {
      name: "隆浜",
      reading: "リュウヒン",
      sex: "male",
      born: "2003-09-08",
      birthplace: "AW生まれ",
      bornAW: true,
      leftAW: "2007-10-27",
      status: "中国へ",
      note: "日本初の双子パンダの兄。秋浜と双子。おとなしく優しい性格。",
      parents: "父:永明 母:梅梅",
      twin: "秋浜",
    },
    {
      name: "秋浜",
      reading: "シュウヒン",
      sex: "male",
      born: "2003-09-08",
      birthplace: "AW生まれ",
      bornAW: true,
      leftAW: "2007-10-27",
      status: "中国へ",
      note: "日本初の双子パンダの弟。中国で4頭の子が誕生、孫も。",
      parents: "父:永明 母:梅梅",
      twin: "隆浜",
    },
    {
      name: "幸浜",
      reading: "コウヒン",
      sex: "male",
      born: "2005-08-23",
      birthplace: "AW生まれ",
      bornAW: true,
      leftAW: "2010-03-15",
      status: "中国へ",
      note: "愛嬌たっぷりのやんちゃな性格。木登りとブランコが好き。初の公募命名パンダ。",
      parents: "父:永明 母:梅梅",
    },
    {
      name: "愛浜",
      reading: "アイヒン",
      sex: "female",
      born: "2006-12-23",
      birthplace: "AW生まれ",
      bornAW: true,
      leftAW: "2012-12-14",
      status: "中国へ",
      note: "食いしん坊で明るい茶色い瞳が特徴。中国でお母さんに。",
      parents: "父:永明 母:梅梅",
      twin: "明浜",
    },
    {
      name: "明浜",
      reading: "メイヒン",
      sex: "male",
      born: "2006-12-23",
      birthplace: "AW生まれ",
      bornAW: true,
      leftAW: "2012-12-14",
      status: "中国へ",
      note: "AW最小の84gで誕生。穏やかで甘えん坊、よく空を見上げていた。",
      parents: "父:永明 母:梅梅",
      twin: "愛浜",
    },
    {
      name: "梅浜",
      reading: "メイヒン",
      sex: "female",
      born: "2008-09-13",
      birthplace: "AW生まれ",
      bornAW: true,
      leftAW: "2013-02",
      status: "中国へ",
      note: "良浜の初めての双子の姉。お昼寝大好きなマイペース。中国でお母さんに。",
      parents: "父:永明 母:良浜",
      twin: "永浜",
    },
    {
      name: "永浜",
      reading: "エイヒン",
      sex: "male",
      born: "2008-09-13",
      birthplace: "AW生まれ",
      bornAW: true,
      leftAW: "2013-02",
      status: "中国へ",
      note: "良浜の初めての双子の弟。やんちゃで甘えん坊。永明似の長い鼻。",
      parents: "父:永明 母:良浜",
      twin: "梅浜",
    },
    {
      name: "海浜",
      reading: "カイヒン",
      sex: "male",
      born: "2010-08-11",
      birthplace: "AW生まれ",
      bornAW: true,
      leftAW: "2017-06",
      status: "中国へ",
      note: "陽浜と双子。",
      parents: "父:永明 母:良浜",
      twin: "陽浜",
    },
    {
      name: "陽浜",
      reading: "ヨウヒン",
      sex: "female",
      born: "2010-08-11",
      birthplace: "AW生まれ",
      bornAW: true,
      leftAW: "2017-06",
      status: "中国へ",
      note: "海浜と双子。",
      parents: "父:永明 母:良浜",
      twin: "海浜",
    },
    {
      name: "優浜",
      reading: "ユウヒン",
      sex: "female",
      born: "2012-08-10",
      birthplace: "AW生まれ",
      bornAW: true,
      leftAW: "2017-06",
      status: "中国へ",
      note: "",
      parents: "父:永明 母:良浜",
    },
    {
      name: "桜浜",
      reading: "オウヒン",
      sex: "female",
      born: "2014-12-02",
      birthplace: "AW生まれ",
      bornAW: true,
      leftAW: "2023-02-22",
      status: "中国へ",
      note: "桃浜と双子。永明と共に中国へ。",
      parents: "父:永明 母:良浜",
      twin: "桃浜",
    },
    {
      name: "桃浜",
      reading: "トウヒン",
      sex: "female",
      born: "2014-12-02",
      birthplace: "AW生まれ",
      bornAW: true,
      leftAW: "2023-02-22",
      status: "中国へ",
      note: "桜浜と双子。永明と共に中国へ。",
      parents: "父:永明 母:良浜",
      twin: "桜浜",
    },
    {
      name: "結浜",
      reading: "ユイヒン",
      sex: "female",
      born: "2016-09-18",
      birthplace: "AW生まれ",
      bornAW: true,
      leftAW: "2025-06-28",
      status: "中国へ",
      note: "頭のてっぺんの寝ぐせのような毛がトレードマーク。",
      parents: "父:永明 母:良浜",
    },
    {
      name: "彩浜",
      reading: "サイヒン",
      sex: "female",
      born: "2018-08-14",
      birthplace: "AW生まれ",
      bornAW: true,
      leftAW: "2025-06-28",
      status: "中国へ",
      note: "75gの超未熟児で誕生。交通安全和歌山夢大使も務めた。",
      parents: "父:永明 母:良浜",
    },
    {
      name: "楓浜",
      reading: "フウヒン",
      sex: "female",
      born: "2020-11-22",
      birthplace: "AW生まれ",
      bornAW: true,
      leftAW: "2025-06-28",
      status: "中国へ",
      note: "コロナ禍に生まれた希望の子。2代目・交通安全和歌山夢大使。AWで生まれた最後のパンダ。",
      parents: "父:永明 母:良浜",
    },
  ];

  // 豆知識
  var trivia = [
    "ジャイアントパンダの学名は「Ailuropoda melanoleuca」。「黒と白の猫足」という意味。",
    "パンダは1日に12〜16時間も竹を食べる。食べる量は体重の約40%にもなる。",
    "パンダの赤ちゃんは約100〜200gで生まれる。母親の体重の約1/900という哺乳類の中でも極端に小さいサイズ。",
    "パンダの「手」には6本目の指（実際には手首の骨の突起）があり、竹を器用につかめる。",
    "永明はアドベンチャーワールドで16頭の父親となり、自然交配の最高齢記録を更新し続けた。",
    "AWで生まれたパンダの名前には白浜町の「浜」がつく。ファンからは「浜家」と呼ばれている。",
    "浜家の血統を持つパンダは4世代・47頭にまで広がっている。",
    "パンダは実はクマの仲間。見た目に反してかなりの力持ちで、木登りも得意。",
    "AW生まれの17頭のうち13頭は公募で命名された。応募総数は約57万人。",
    "パンダの白黒模様には諸説あるが、有力なのは竹林と雪の中でのカモフラージュ説。",
    "AWは30年間でパンダに約1,500トンの竹を提供。グルメなので実際に食べたのは約700トン。",
    "梅梅は飼育下で世界初、双子の赤ちゃんを自分の力で育て上げたお母さんパンダ。",
    "彩浜は75g、明浜は84gで生まれた超小さな赤ちゃん。スタッフの懸命なケアで大きく成長した。",
    "パンダの消化効率は非常に悪く、食べた竹の約20%しか栄養として吸収できない。",
    "野生のパンダの寿命は約20年。飼育下では30年以上生きることもある。永明は32歳まで生きた。",
    "パンダの目は実は結構小さい。目の周りの黒い模様が目を大きく見せている。",
    "中国語でパンダは「大熊猫（ダーシォンマオ）」。大きなクマネコという意味。",
    "世界の飼育下パンダは600頭を超え、30年間で国際共同繁殖研究は21か国に広がった。",
  ];

  // ============================
  // 日数計算
  // ============================

  function daysBetween(d1, d2) {
    var ms = Math.abs(d2.getTime() - d1.getTime());
    return Math.floor(ms / (1000 * 60 * 60 * 24));
  }

  function formatDate(d) {
    return d.getFullYear() + "年" + (d.getMonth() + 1) + "月" + d.getDate() + "日";
  }

  // ============================
  // 現在のパンダ数
  // ============================

  function renderCurrentCount() {
    var el = document.getElementById("currentCount");
    var msgEl = document.getElementById("countMessage");
    var dateEl = document.getElementById("countDate");
    var today = new Date();

    el.textContent = CURRENT_COUNT;

    if (CURRENT_COUNT === 0) {
      var absentDays = daysBetween(LAST_DEPARTURE, today);
      msgEl.textContent =
        "現在、アドベンチャーワールドにパンダはいません。" +
        absentDays + "日目の不在です。";
    } else {
      msgEl.textContent =
        "アドベンチャーワールドに" + CURRENT_COUNT + "頭のパンダがいます。";
    }

    dateEl.textContent = formatDate(today) + " 現在";
  }

  // ============================
  // 在園カウンター
  // ============================

  function renderAbsenceCounter() {
    var today = new Date();
    // パンダがいた期間: 1994-09-06 〜 2025-06-28
    var presentDays = daysBetween(FIRST_ARRIVAL, LAST_DEPARTURE);
    // パンダがいない期間: 2025-06-28 〜 今日
    var absentDays = daysBetween(LAST_DEPARTURE, today);

    document.getElementById("daysPresent").textContent =
      presentDays.toLocaleString();
    document.getElementById("daysAbsent").textContent =
      absentDays.toLocaleString();

    var pct = ((presentDays / (presentDays + absentDays)) * 100).toFixed(1);
    document.getElementById("counterNote").textContent =
      "1994年9月6日の永明・蓉浜来園から起算。全体の" + pct + "%はパンダがいた日々。";
  }

  // ============================
  // タイムライン
  // ============================

  function renderTimeline() {
    var track = document.getElementById("timelineTrack");
    var events = [];

    // 来園・誕生イベント
    pandas.forEach(function (p) {
      if (p.arrivedAW) {
        events.push({
          date: p.arrivedAW,
          sortKey: p.arrivedAW + "-0",
          type: p.bornAW ? "birth" : "arrival",
          panda: p,
        });
      } else if (p.bornAW && p.born) {
        events.push({
          date: p.born,
          sortKey: p.born + "-0",
          type: "birth",
          panda: p,
        });
      }
    });

    events.sort(function (a, b) {
      return a.sortKey > b.sortKey ? 1 : -1;
    });

    // 同じ日のイベントを結合（双子など）
    var merged = [];
    events.forEach(function (ev) {
      var last = merged[merged.length - 1];
      if (last && last.date === ev.date && last.type === ev.type) {
        last.pandas.push(ev.panda);
      } else {
        merged.push({
          date: ev.date,
          type: ev.type,
          pandas: [ev.panda],
        });
      }
    });

    var html = "";
    merged.forEach(function (group) {
      var year = group.date.substring(0, 4);
      var dotClass =
        group.type === "birth"
          ? "dot-birth"
          : group.type === "arrival"
          ? "dot-arrival"
          : "dot-departure";

      var names = group.pandas
        .map(function (p) {
          return p.name + "（" + p.reading + "）";
        })
        .join("・");

      var typeLabel =
        group.type === "birth" ? "誕生" : "来園";

      var tags = group.pandas
        .map(function (p) {
          var sexTag =
            p.sex === "male"
              ? '<span class="tl-tag tag-male">オス</span>'
              : '<span class="tl-tag tag-female">メス</span>';

          var statusTag = "";
          if (p.died) {
            statusTag = '<span class="tl-tag tag-passed">永眠</span>';
          } else if (p.status && p.status.indexOf("中国") !== -1) {
            statusTag = '<span class="tl-tag tag-status">中国へ</span>';
          } else if (p.status && p.status.indexOf("帰国") !== -1) {
            statusTag = '<span class="tl-tag tag-status">帰国</span>';
          }

          return sexTag + statusTag;
        })
        .join(" ");

      var descs = group.pandas
        .filter(function (p) {
          return p.note;
        })
        .map(function (p) {
          return p.note;
        })
        .join(" ");

      html +=
        '<div class="tl-item">' +
        '<div class="tl-dot ' + dotClass + '"></div>' +
        '<div class="tl-year">' + year + "年 " + typeLabel + "</div>" +
        '<div class="tl-title">' + names + "</div>" +
        '<div class="tl-desc">' + descs + "</div>" +
        '<div>' + tags + "</div>" +
        "</div>";
    });

    track.innerHTML = html;
  }

  // ============================
  // 豆知識
  // ============================

  var usedTrivia = [];

  function getRandomTrivia() {
    if (usedTrivia.length >= trivia.length) {
      usedTrivia = [];
    }
    var available = trivia.filter(function (t) {
      return usedTrivia.indexOf(t) === -1;
    });
    var idx = Math.floor(Math.random() * available.length);
    var picked = available[idx];
    usedTrivia.push(picked);
    return picked;
  }

  function renderTrivia() {
    document.getElementById("triviaText").textContent = getRandomTrivia();
  }

  // ============================
  // 初期化
  // ============================

  function init() {
    initGlobalNav();
    renderCurrentCount();
    renderAbsenceCounter();
    renderTimeline();
    renderTrivia();

    document.getElementById("triviaBtn").addEventListener("click", function () {
      renderTrivia();
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
