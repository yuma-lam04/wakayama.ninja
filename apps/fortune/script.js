// ========== データプール ==========

const FORTUNES = ['大吉', '吉', '中吉', '小吉', '末吉', '凶', '大凶'];

// 左から、大吉:15%, 吉:25%, 中吉:20%, 小吉:15%, 末吉:15%, 凶:7%, 大凶:3%
const FORTUNE_WEIGHTS = [15, 25, 20, 15, 15, 7, 3];

const COMMENTS = [
  '今日は南紀方面に縁がありそう',
  '山の空気が力をくれる日',
  '潮風がいい知らせを運んでくる',
  '紀の川のように穏やかに過ごせそう',
  '温泉に浸かると運気が上がるかも',
  '高野山の方角に吉あり',
  '熊野の神様が見守ってくれている',
  '柑橘の香りが幸運を呼ぶ',
  '白浜の波が背中を押してくれる日',
  '今日はみかんを食べると吉',
  '海沿いをドライブするといいことがある',
  '紀州の梅干しが元気をくれる日',
  '森の静けさが答えをくれる',
  '太平洋からのエネルギーを感じる日',
  '古道を歩くように一歩一歩進むと吉',
  '夕日が綺麗に見える日は運気も上がる',
  '地元の味が幸せを連れてくる',
  '水辺に行くと気持ちが整う',
  '今日は少し冒険してみると吉',
  '穏やかな波長の一日になりそう',
  '友ヶ島の方角に幸運があるかも',
  '高野山の空気が心をクリアにしてくれる日',
  '熊野古道の歴史があなたを後押しする日',
  '那智の滝のように勢いよく行動すると吉',
  '温泉でリラックスすると運気が上がる',
  '紀三井寺の観音様が見守ってくれている',
  '橋杭岩のように強い意志が幸運を引き寄せる',
  '円月島の美しさがあなたにインスピレーションを与える日',
  '和歌山城の歴史があなたを勇気づける日',
  '潮岬の灯台が道を照らしてくれる日',
  '千畳敷の広大さがあなたの可能性を広げる日',
  '和歌山大学の知識があなたを助ける日',
  '龍神温泉の神秘的な力があなたを守る日',
  '川湯温泉の自然の力があなたを癒す日',
  '南紀白浜空港から新しい出会いがあるかも',
  '有田市の陶器があなたに幸運をもたらす日',
  '串本海中公園の海の生き物があなたにエネルギーをくれる日',
  '根来寺の静けさがあなたの心を落ち着かせる日',
  '加太の海の幸があなたに元気をくれる日',
  '道成寺の伝説があなたに勇気を与える日',
  '紀州東照宮の歴史があなたを後押しする日',
  '養翠園の美しい庭園があなたにインスピレーションを与える日',
  'ポルトヨーロッパの異国情緒があなたに新しい視点をもたらす日',
  '白崎海洋公園の壮大な景色があなたに力をくれる日',
  '生石高原の広大な自然があなたにエネルギーを与える日',
  '護摩壇山の神聖な空気があなたを守る日',
  '瀞峡の神秘的な力があなたを癒す日',
  '太地町立くじらの博物館のクジラたちがあなたに幸運をもたらす日',
  '日ノ御埼灯台の光があなたの道を照らしてくれる日',
];

const SPOTS = [
  '白浜', '熊野古道', '高野山', '那智の滝', '友ヶ島',
  'アドベンチャーワールド', '円月島', '橋杭岩', '紀三井寺', '和歌山城',
  '潮岬', '千畳敷', '三段壁', '龍神温泉', '川湯温泉',
  '南紀白浜空港', '有田市', '串本海中公園', '根来寺', '加太',
  '道成寺', '紀州東照宮', '養翠園', 'ポルトヨーロッパ', '白崎海洋公園',
  '生石高原', '護摩壇山', '瀞峡', '太地町立くじらの博物館', '日ノ御埼灯台',
];

const FOODS = [
  'めはり寿司', '梅干し', 'クエ鍋', 'しらす丼', '柿の葉寿司',
  'グリーンソフト', '紀州南高梅', 'かげろう', 'てんかけラーメン', '金山寺味噌',
  '紀州うめどり', '太刀魚', 'さんま寿司', '醤油餅', 'じゃばら果汁',
  '湯浅醤油', '紀州備長炭焼き鳥', 'せち焼き', '鯨の竜田揚げ', '茶粥',
  '有田みかんジュース', '紀州あせ寿司', 'イノブタ料理', '鮎の塩焼き', 'つれもて料理',
  '高菜の漬物', '釜揚げしらす', '梅うどん', '紅生姜天', 'デラックスケーキ',
];

const MIKANS = [
  '有田みかん', 'デコポン', 'はっさく', '清見', 'ポンカン',
  '甘夏', '三宝柑', 'じゃばら', '不知火', 'せとか',
  '紀州みかん', '田口早生', '宮川早生', '日南1号', 'ゆら早生',
  '由良産温州みかん', 'はるみ', '津之輝', '天草', '南津海',
  'いよかん', '河内晩柑', '文旦', '金柑', 'タンカン',
];

// ========== ハッシュ関数 ==========

function simpleHash(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32bit integer
  }
  return Math.abs(hash);
}

// ========== 日付シード ==========

function getDateSeed() {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}${mm}${dd}`;
}

function pickFromPool(pool, seed, category) {
  // カテゴリごとに異なるソルトを混ぜて分散を改善
  const salt = category.split('').reduce((acc, c) => acc + c.charCodeAt(0), 0);
  const hash = simpleHash(seed + '_' + salt + '_' + category);
  return pool[hash % pool.length];
}

function pickFortune(seed) {
  const hash = simpleHash(seed + 'fortune');
  const totalWeight = FORTUNE_WEIGHTS.reduce((a, b) => a + b, 0);
  let roll = hash % totalWeight;
  for (let i = 0; i < FORTUNE_WEIGHTS.length; i++) {
    roll -= FORTUNE_WEIGHTS[i];
    if (roll < 0) return FORTUNES[i];
  }
  return FORTUNES[0];
}

// ========== おみくじ結果生成 ==========

function generateFortune() {
  const seed = getDateSeed();
  return {
    rank: pickFortune(seed),
    comment: pickFromPool(COMMENTS, seed, 'comment'),
    spot: pickFromPool(SPOTS, seed, 'spot'),
    food: pickFromPool(FOODS, seed, 'food'),
    mikan: pickFromPool(MIKANS, seed, 'mikan'),
    date: formatDate(new Date()),
  };
}

function formatDate(date) {
  const y = date.getFullYear();
  const m = date.getMonth() + 1;
  const d = date.getDate();
  const days = ['日', '月', '火', '水', '木', '金', '土'];
  const day = days[date.getDay()];
  return `${y}年${m}月${d}日（${day}）`;
}

// ========== シェアボタン ==========

function getShareText(fortune) {
  return `今日の運勢は【${fortune.rank}】！ ラッキーみかんは【${fortune.mikan}】\n#和歌山おみくじ`;
}

function getShareUrl() {
  return 'https://wakayama.ninja/fortune';
}

function getShareTitle() {
  return '今日の和歌山おみくじ';
}

function buildShareButtons(fortune) {
  const text = getShareText(fortune);
  const url = getShareUrl();
  const title = getShareTitle();
  const encodedText = encodeURIComponent(text);
  const encodedUrl = encodeURIComponent(url);
  const encodedBoth = encodeURIComponent(text + '\n' + url);

  const services = [
    {
      name: '端末で共有',
      color: '#FF9900',
      icon: null,
      action: 'nativeShare',
      isSupported: function() {
        return typeof navigator !== 'undefined' && typeof navigator.share === 'function';
      },
    },
    {
      name: '結果をコピー',
      color: '#4B5563',
      icon: null,
      action: 'copyShareText',
    },
    {
      name: 'X',
      color: '#000000',
      icon: 'x',
      href: `https://twitter.com/intent/tweet?text=${encodedText}&url=${encodedUrl}`,
    },
    {
      name: 'Facebook',
      color: '#1877F2',
      icon: 'facebook',
      href: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`,
    },
    {
      name: 'LINE',
      color: '#06C755',
      icon: 'line',
      href: `https://social-plugins.line.me/lineit/share?url=${encodedUrl}&text=${encodedText}`,
    },
    {
      name: 'SMS',
      color: '#34C759',
      icon: null,
      href: `sms:?&body=${encodedBoth}`,
    },
    {
      name: 'タイッツー',
      color: '#F2994A',
      icon: null,
      href: `https://taittsuu.com/share?text=${encodedBoth}`,
    },
    {
      name: 'Threads',
      color: '#000000',
      icon: 'threads',
      href: `https://www.threads.net/intent/post?text=${encodedBoth}`,
    },
    {
      name: 'WhatsApp',
      color: '#25D366',
      icon: 'whatsapp',
      href: `https://api.whatsapp.com/send?text=${encodedBoth}`,
    },
    {
      name: 'Telegram',
      color: '#26A5E4',
      icon: 'telegram',
      href: `https://t.me/share/url?url=${encodedUrl}&text=${encodedText}`,
    },
    {
      name: 'はてなブックマーク',
      color: '#00A4DE',
      icon: 'hatenabookmark',
      href: `https://b.hatena.ne.jp/entry/s/wakayama.ninja/fortune`,
    },
    {
      name: 'Pocket',
      color: '#EF3F56',
      icon: 'pocket',
      href: `https://getpocket.com/save?url=${encodedUrl}&title=${encodedText}`,
    },
    {
      name: 'Pinterest',
      color: '#E60023',
      icon: 'pinterest',
      href: `https://pinterest.com/pin/create/button/?url=${encodedUrl}&description=${encodedText}`,
    },
    {
      name: 'Tumblr',
      color: '#36465D',
      icon: 'tumblr',
      href: `https://www.tumblr.com/widgets/share/tool?canonicalUrl=${encodedUrl}&caption=${encodedText}`,
    },
    {
      name: 'Reddit',
      color: '#FF4500',
      icon: 'reddit',
      href: `https://www.reddit.com/submit?url=${encodedUrl}&title=${encodedText}`,
    },
    {
      name: 'Hacker News',
      color: '#FF6600',
      icon: 'ycombinator',
      href: `https://news.ycombinator.com/submitlink?u=${encodedUrl}&t=${encodedText}`,
    },
    {
      name: 'LinkedIn',
      color: '#0A66C2',
      icon: 'linkedin',
      href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`,
    },
    {
      name: 'note',
      color: '#41C9B4',
      icon: null,
      href: `https://note.com/intent/post?url=${encodedUrl}&text=${encodedText}`,
    },
    {
      name: 'mixi',
      color: '#D1A64B',
      icon: null,
      href: `https://mixi.jp/share.pl?u=${encodedUrl}`,
    },
    {
      name: 'Mastodon',
      color: '#6364FF',
      icon: 'mastodon',
      href: `https://mastodonshare.com/?text=${encodedBoth}`,
    },
    {
      name: 'Misskey',
      color: '#96C93D',
      icon: 'misskey',
      href: `https://misskeyshare.link/share.html?text=${encodedBoth}`,
    },
    {
      name: 'Bluesky',
      color: '#0085FF',
      icon: 'bluesky',
      href: `https://bsky.app/intent/compose?text=${encodedBoth}`,
    },
    {
      name: 'Weibo',
      color: '#E6162D',
      icon: 'sinaweibo',
      href: `https://service.weibo.com/share/share.php?url=${encodedUrl}&title=${encodedText}`,
    },
    {
      name: 'KakaoTalk',
      color: '#FEE500',
      icon: 'kakaotalk',
      href: `https://story.kakao.com/share?url=${encodedUrl}`,
    },
    {
      name: 'VK',
      color: '#0077FF',
      icon: 'vk',
      href: `https://vk.com/share.php?url=${encodedUrl}&title=${encodedText}`,
    },
    {
      name: 'Odnoklassniki',
      color: '#EE8208',
      icon: 'odnoklassniki',
      href: `https://connect.ok.ru/offer?url=${encodedUrl}&title=${encodedText}`,
    },
    {
      name: 'Viber',
      color: '#7360F2',
      icon: 'viber',
      href: `viber://forward?text=${encodedBoth}`,
    },
    {
      name: 'Snapchat',
      color: '#FFFC00',
      icon: 'snapchat',
      href: `https://www.snapchat.com/scan?attachmentUrl=${encodedUrl}`,
    },
    {
      name: 'XING',
      color: '#006567',
      icon: 'xing',
      href: `https://www.xing.com/spi/shares/new?url=${encodedUrl}`,
    },
    {
      name: 'Skype',
      color: '#00AFF0',
      icon: 'skype',
      href: `https://web.skype.com/share?url=${encodedUrl}&text=${encodedText}`,
    },
    {
      name: 'Flipboard',
      color: '#E12828',
      icon: 'flipboard',
      href: `https://share.flipboard.com/bookmarklet/popout?v=2&url=${encodedUrl}&title=${encodedText}`,
    },
    {
      name: 'Diaspora',
      color: '#000000',
      icon: 'diaspora',
      href: `https://share.diasporafoundation.org/?url=${encodedUrl}&title=${encodedText}`,
    },
    {
      name: 'Taringa',
      color: '#2B8CC4',
      icon: null,
      href: `https://www.taringa.net/widgets/share.php?url=${encodedUrl}&body=${encodedText}`,
    },
    {
      name: 'Gmail',
      color: '#EA4335',
      icon: 'gmail',
      href: `mailto:?subject=${encodeURIComponent('今日の和歌山おみくじ')}&body=${encodedBoth}`,
    },
    {
      name: 'Outlook',
      color: '#0078D4',
      icon: 'microsoftoutlook',
      href: `mailto:?subject=${encodeURIComponent('今日の和歌山おみくじ')}&body=${encodedBoth}`,
    },
    {
      name: 'Evernote',
      color: '#00A82D',
      icon: 'evernote',
      href: `https://www.evernote.com/clip.action?url=${encodedUrl}&title=${encodedText}`,
    },
    {
      name: 'Teams',
      color: '#6264A7',
      icon: 'microsoftteams',
      href: `https://teams.microsoft.com/share?href=${encodedUrl}&msgText=${encodedText}`,
    },
    {
      name: 'WordPress',
      color: '#21759B',
      icon: 'wordpress',
      href: `https://wordpress.com/press-this.php?u=${encodedUrl}&t=${encodedText}`,
    },
  ];

  return services
    .filter(service => !service.isSupported || service.isSupported())
    .map(service => ({ ...service, shareText: text, shareUrl: url, shareTitle: title }));
}

// ========== DOM描画 ==========

function renderFortune(fortune) {
  document.getElementById('fortuneRank').textContent = fortune.rank;
  document.getElementById('fortuneComment').textContent = fortune.comment;
  document.getElementById('luckySpot').textContent = fortune.spot;
  document.getElementById('luckyFood').textContent = fortune.food;
  document.getElementById('luckyMikan').textContent = fortune.mikan;
  document.getElementById('fortuneDate').textContent = fortune.date + ' のおみくじ';

  // 運勢ランクに応じたスタイル切り替え
  const resultEl = document.querySelector('.fortune-result');
  resultEl.setAttribute('data-rank', fortune.rank);
}

function renderShareButtons(fortune) {
  const grid = document.getElementById('shareGrid');
  const services = buildShareButtons(fortune);
  grid.replaceChildren();

  services.forEach(service => {
    const control = createShareControl(service);

    if (service.icon) {
      // Simple Icons CDN からSVGアイコンを読み込む
      const img = document.createElement('img');
      img.className = 'share-btn-icon';
      img.src = `https://cdn.simpleicons.org/${service.icon}/${service.color.replace('#', '')}`;
      img.alt = service.name;
      img.width = 18;
      img.height = 18;
      img.loading = 'lazy';
      // 読み込み失敗時は頭文字フォールバックに差し替え
      img.onerror = function() {
        const fallback = createFallbackIcon(service);
        this.replaceWith(fallback);
      };
      control.appendChild(img);
    } else {
      control.appendChild(createFallbackIcon(service));
    }

    const name = document.createElement('span');
    name.className = 'share-btn-name';
    name.textContent = service.name;

    control.appendChild(name);
    grid.appendChild(control);
  });
}

function createShareControl(service) {
  if (!service.action) {
    const a = document.createElement('a');
    a.href = service.href;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.className = 'share-btn';
    return a;
  }

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'share-btn';
  button.addEventListener('click', () => handleShareAction(service, button));
  return button;
}

async function handleShareAction(service, button) {
  const shareText = service.shareText + '\n' + service.shareUrl;

  if (service.action === 'nativeShare') {
    try {
      await navigator.share({
        title: service.shareTitle,
        text: service.shareText,
        url: service.shareUrl,
      });
    } catch (error) {
      if (error.name !== 'AbortError') {
        copyShareText(shareText, button);
      }
    }
    return;
  }

  if (service.action === 'copyShareText') {
    copyShareText(shareText, button);
  }
}

async function copyShareText(text, button) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
    } else {
      fallbackCopyText(text);
    }
    showShareButtonFeedback(button, 'コピー済み');
  } catch (error) {
    try {
      fallbackCopyText(text);
      showShareButtonFeedback(button, 'コピー済み');
    } catch (fallbackError) {
      showShareButtonFeedback(button, 'コピー失敗');
    }
  }
}

function fallbackCopyText(text) {
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.top = '-1000px';
  document.body.appendChild(textarea);
  textarea.select();
  const copied = document.execCommand('copy');
  textarea.remove();
  if (!copied) {
    throw new Error('Copy command was not accepted.');
  }
}

function showShareButtonFeedback(button, label) {
  const name = button.querySelector('.share-btn-name');
  if (!name) return;

  const original = name.textContent;
  name.textContent = label;
  window.setTimeout(() => {
    name.textContent = original;
  }, 1400);
}

function createFallbackIcon(service) {
  const fallback = document.createElement('span');
  fallback.className = 'share-btn-icon share-btn-icon-fallback';
  fallback.style.backgroundColor = service.color;
  fallback.textContent = service.name.charAt(0);
  return fallback;
}

// ========== 初期化 ==========

function init() {
  const fortune = generateFortune();
  renderFortune(fortune);
  renderShareButtons(fortune);
}

onReady(init);
