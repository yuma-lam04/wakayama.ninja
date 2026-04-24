// ===== 質問データ =====
// 後で自由に差し替え可能。score は 0〜10 の範囲で設定。
// 満点 = 問題数 × 10 = 100 として計算。
window.kenmindoQuizData = {
  scoreMap: {
    a: 10,
    b: 8,
    c: 5,
    d: 3,
    e: 2,
    f: 1,
    n: 7,
    q: 4,
    z: 0
  },
  questions: [
    {
      q: "冬場、家にみかん箱がある光景はどれくらい自然?",
      choices: [
        { text: "ほぼ毎年見る", scoreKey: "a" },
        { text: "たまにある", scoreKey: "n" },
        { text: "ネット入りなら分かる", scoreKey: "d" },
        { text: "あまり見ない", scoreKey: "z" },
      ],
    },
    {
      q: "「潮岬」の読み方、すぐ出てくる?",
      choices: [
        { text: "しおのみさき", scoreKey: "a" },
        { text: "しおみさき", scoreKey: "q" },
        { text: "しおざき", scoreKey: "f" },
        { text: "初めて見た", scoreKey: "z" },
      ],
    },
    {
      q: "「茶がゆ」を地元で何て呼ぶか知ってる?",
      choices: [
        { text: "おかいさん", scoreKey: "a" },
        { text: "ちゃめし", scoreKey: "f" },
        { text: "ゆがゆ", scoreKey: "z" },
        { text: "知らない", scoreKey: "z" },
      ],
    },
    {
      q: "「金山寺味噌」の立ち位置として近いのは?",
      choices: [
        { text: "そのまま食べるおかず味噌", scoreKey: "a" },
        { text: "味噌汁に溶く普通の味噌", scoreKey: "d" },
        { text: "みかんを使った保存食", scoreKey: "z" },
        { text: "名前だけ聞いたことある", scoreKey: "f" },
      ],
    },
    {
      q: "待ち合わせで「和歌山駅ね」と言われたら、まずどうする?",
      choices: [
        { text: "JR和歌山駅を思い浮かべる", scoreKey: "a" },
        { text: "念のためどっちか確認する", scoreKey: "b" },
        { text: "南海の和歌山市駅を思い浮かべる", scoreKey: "q" },
        { text: "駅の区別があまりない", scoreKey: "z" },
      ],
    },
    {
      q: "「めはり寿司」と聞いてイメージに近いのは?",
      choices: [
        { text: "高菜の葉で包んだごはん", scoreKey: "a" },
        { text: "梅干しが主役の押し寿司", scoreKey: "e" },
        { text: "しらすが山盛りの丼", scoreKey: "f" },
        { text: "名前だけ聞いたことある", scoreKey: "z" },
      ],
    },
    {
      q: "「有田みかん」と聞いてまず浮かぶのは?",
      choices: [
        { text: "和歌山の定番みかんブランド", scoreKey: "a" },
        { text: "どこかの道の駅の名前っぽい", scoreKey: "e" },
        { text: "温泉地のお土産", scoreKey: "z" },
        { text: "聞いたことがない", scoreKey: "z" },
      ],
    },
    {
      q: "白浜の「白良浜」、見た印象に近いのは?",
      choices: [
        { text: "白い砂がきれいなビーチ", scoreKey: "a" },
        { text: "岩場メインの海岸", scoreKey: "e" },
        { text: "山の展望台", scoreKey: "z" },
        { text: "名前だけで場所が浮かばない", scoreKey: "z" },
      ],
    },
    {
      q: "「南高梅」と聞いて一番しっくりくるのは?",
      choices: [
        { text: "和歌山を代表する梅の品種", scoreKey: "a" },
        { text: "みかんの品種名", scoreKey: "z" },
        { text: "醤油の銘柄", scoreKey: "z" },
        { text: "聞いたことはあるけどよく知らない", scoreKey: "d" },
      ],
    },
    {
      q: "アドベンチャーワールドに行った回数は?",
      choices: [
        { text: "両手でも足りない", scoreKey: "a" },
        { text: "両手で足りる", scoreKey: "b" },
        { text: "片手で足りる", scoreKey: "c" },
        { text: "行ったことない", scoreKey: "z" },
      ],
    },
  ],
  comments: [
    { min: 0, max: 20, text: "もう少し和歌山に興味をもってもいいかも" },
    { min: 21, max: 40, text: "和歌山に数回行ったことある程度" },
    { min: 41, max: 60, text: "そこそこ和歌山県民" },
    { min: 61, max: 80, text: "かなり和歌山県民" },
    { min: 81, max: 100, text: "生粋の和歌山県民　和歌山に愛し和歌山に愛されている" },
  ],
};
