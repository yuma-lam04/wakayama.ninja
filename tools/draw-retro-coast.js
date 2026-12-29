#!/usr/bin/env node

// 旧式トップの看板を再描画する。実行は node tools/draw-retro-coast.js
const fs = require("node:fs");
const path = require("node:path");
const { crc32, deflateSync } = require("node:zlib");

const HEIGHT = 80;
const OUT = path.join(__dirname, "../apps/retro-top");

// 幅ごとに構図を決め、同じ構図から昼・夕・夜を描く。
const scenes = [
  {
    width: 480, seed: 8423, files: { day: "coast", sunset: "sunset", night: "night" },
    hills: [226, 174], islands: [[66, 57, 36, 10], [465, 62, 65, 17], [380, 55, 14, 3]],
    tower: 426, grove: [398, 466], yachts: [[121, 62], [336, 70]],
    trees: [[5, 51], [24, 76], [469, 81]],
    fruit: [[7, 36, 7], [32, 42, 8], [16, 56, 9], [40, 66, 8], [61, 77, 9], [8, 76, 7], [457, 73, 7], [475, 64, 8]],
    dayClouds: [[65, 20, 1.35], [118, 30, 0.66], [313, 9, 0.65], [456, 16, 1.5], [368, 30, 0.76]],
    nightClouds: [[20, 23, 0.86], [83, 26, 0.52], [374, 24, 0.96], [478, 30, 0.53]],
    sunsetClouds: [[27, 15, 1.08], [147, 12, 0.62], [374, 26, 0.76], [455, 10, 0.81]],
    sun: 120, returningYacht: [354, 69], fishingBoat: [352, 63],
    birds: [99, 110, 358], moon: 111,
  },
  {
    width: 320, seed: 1191714056, files: { day: "coast-narrow", sunset: "sunset-small", night: "night-small" },
    hills: [160, 111], islands: [[32, 57, 24, 10], [308, 62, 50, 17], [226, 55, 13, 3]],
    tower: 278, grove: [262, 320], yachts: [[58, 62], [250, 70]],
    trees: [[-13, 51], [0, 76], [315, 83]],
    fruit: [[3, 38, 7], [18, 48, 8], [7, 65, 9], [31, 73, 8], [296, 76, 7], [315, 65, 8]],
    dayClouds: [[34, 18, 1.15], [78, 30, 0.6], [216, 7, 0.6], [313, 15, 1.4], [240, 29, 0.72]],
    nightClouds: [[6, 24, 0.8], [47, 27, 0.48], [238, 23, 0.68]],
    sunsetClouds: [[8, 14, 0.9], [95, 10, 0.5], [246, 24, 0.6], [310, 12, 0.8]],
    sun: 52, returningYacht: [246, 70], fishingBoat: [247, 69],
    birds: [75, 85, 239], moon: 74,
  },
];

// 星や光を増やしても地形や波の乱数列がずれないようにする。
function randomSequence(seed) {
  return (limit) => {
    seed = (seed * 16807) % 2147483647;
    return Math.floor(seed / 2147483647 * limit);
  };
}

function draw(scene, period) {
  const { width, tower, moon, sun } = scene;
  const sunset = period === "sunset";
  const night = period === "night";
  // どの時間帯も同じ位置に描き、昼・夕・夜の順で色を指定する。
  const tone = (day, dusk, dark) => night ? dark : sunset ? dusk : day;
  const rand = randomSequence(scene.seed);
  const light = randomSequence(8423);
  const pixels = Buffer.alloc(width * HEIGHT * 4);
  const white = "fffefd";

  function dot(x, y, color) {
    if (x >= 0 && x < width && y >= 0 && y < HEIGHT) {
      pixels.writeUInt32BE(parseInt(color + "ff", 16), (x + y * width) * 4);
    }
  }

  function rect(x, y, w, h, color) {
    for (let i = 0; i < w; i++) {
      for (let j = 0; j < h; j++) dot(x + i, y + j, color);
    }
  }

  function oval(x, y, w, h, color) {
    for (let i = -w; i <= w; i++) {
      for (let j = -h; j <= h; j++) {
        if (i * i / (w * w) + j * j / (h * h) <= 1.01) dot(x + i, y + j, color);
      }
    }
  }

  // 空と雲。夕日と月は雲の奥に描き、真下の海面に光を映す。
  if (night) {
    const sky = ["0a0939", "171453", "282270", "453687", "70469c", "a354a1", "df7ea7", "ffb483"];
    sky.forEach((c, i) => rect(0, i * 7, width, 7, c));
    for (let i = 0; i < 180; i++) {
      const x = light(width), y = light(43);
      dot(x, y, ["8c91ff", "fef2bb", "f8ebff", "f79dd0"][light(4)]);
      if (i % 13 === 0) {
        rect(x - 2, y, 5, 1, "ffffd0");
        rect(x, y - 3, 1, 7, "ffffd0");
      }
    }
    oval(moon, 15, 15, 15, "453784");
    oval(moon, 15, 13, 13, "9970aa");
    oval(moon, 15, 12, 12, "ffdb7a");
    oval(moon + 1, 14, 11, 11, "fff9cc");
    oval(moon + 4, 15, 3, 2, "ffef99");
    oval(moon + 7, 11, 2, 2, "ffef99");
  } else if (sunset) {
    const sky = ["6850a1", "975aaa", "c8619b", "eb6d7e", "ff8563", "ffa34c", "ffc057", "ffe083", "fff3ac"];
    sky.forEach((c, i) => rect(0, i * 6, width, 6, c));
    oval(sun, 38, 22, 17, "ffac47");
    oval(sun, 38, 17, 15, "ffd555");
    oval(sun, 38, 13, 13, "fff58b");
    oval(sun, 38, 11, 11, "ffffdb");
    rect(sun - 32, 34, 23, 1, "ffdd80");
    rect(sun + 6, 39, 33, 1, "ffc25d");
    rect(sun - 23, 43, 20, 1, "ffb755");
  } else {
    const sky = ["4098ef", "5db7fa", "74cdff", "91deff", "b4efff", "daf9ff"];
    sky.forEach((c, i) => rect(0, i * 9, width, 10, c));
  }

  // 日中の積雲は夜には切れて、低い位置に薄い雲だけが残る。
  const clouds = tone(scene.dayClouds, scene.sunsetClouds, scene.nightClouds);
  const cloud = tone(white, "a64e83", "413881");
  for (const [x, y, scale] of clouds) {
    const parts = [[0, 0, 23, 3], [5, -4, 10, 5], [-9, -2, 8, 5], [12, 0, 10, 4], [-19, 1, 9, 2], [18, 2, 13, 1]];
    for (const [dx, dy, rx, ry] of parts) {
      const cx = x + Math.round(dx * scale), cy = y + Math.round(dy * scale);
      const w = Math.ceil(rx * scale), h = Math.ceil(ry * scale);
      oval(cx, cy, w, h, tone("b9eaff", "ffad77", "7661af"));
      oval(cx - 1, cy - 2, w, h, cloud);
    }
    rect(x - 40, y + 3, night ? 55 : 70, 1, cloud);
    rect(x - 32, y + 6, 18, 1, tone(cloud, "ffc478", "ac70bb"));
  }
  if (!night) {
    const birds = sunset ? [sun - 25, sun - 13, sun - 36] : scene.birds;
    birds.forEach((x, i) => {
      const y = (sunset ? 15 : 9) + i * 4;
      for (const side of [-1, 1]) {
        rect(x + side * 2 - 1, y, 3, 1, "24456d");
        dot(x + side, y + 1, "24456d");
      }
      dot(x, y + 2, "24456d");
    });
  }

  // 遠景の山並みと手前の波はどの時間帯も同じ輪郭を使う。
  const [center, spread] = scene.hills;
  const hills = tone(["509bc2", "247b99"], ["b8556b", "6c3c68"], ["513788", "262563"]);
  const ridges = tone(["79bed1", "41aaa3"], ["e98068", "a4556b"], ["785098", "393779"]);
  for (let i = 0; i < 2; i++) {
    for (let x = 0; x < width; x++) {
      const size = Math.min(1, ((x - center) / spread) ** 2);
      const rise = 16 + 4 * Math.sin(0.086 * x + 1 + i) + 3 * Math.sin(0.14 * x + i);
      const y = Math.round(52 + i * 4 - size * rise - rand(2));
      rect(x, y, 1, 56 - y, hills[i]);
      rect(x, y, 1, rand(4) + 1, ridges[i]);
    }
  }

  const sea = tone(
    ["168ed3", "16a4df", "1bbfe4", "31d5e1", "68e6df"],
    ["fe9758", "ed6d57", "c04d66", "894271", "603767"],
    ["572e8b", "35217e", "291759", "101548", "0e1338"],
  );
  const waves = tone(["aefafa", "ffffff", "0095c8"], ["ffae65", "ffcf83", "934467"], ["ac7cd7", "fc94ba", "8665ce"]);
  sea.forEach((c, i) => rect(0, 53 + i * 6, width, 6, c));
  for (let i = 0; i < 295; i++) {
    rect(rand(width), 53 + rand(27), 2 + rand(8), 1, waves[rand(3)]);
  }
  if (sunset) {
    // 手前ほど光の筋を広げ、波の隙間に夕日を映す。
    for (let y = 53; y < HEIGHT; y++) {
      const spread = 7 + Math.floor((y - 53) / 2);
      for (let i = 0; i < 4; i++) {
        rect(sun - spread + light(spread * 2) - 3, y, 3 + light(10), 1, i % 2 ? "ffbd35" : "ffec70");
      }
      rect(sun - 6 + light(7), y, 3 + light(6), 1, "fffac6");
    }
  } else if (night) {
    for (let i = 0; i < 54; i++) {
      rect(moon + light(26) - 16, 53 + light(27), 1 + light(10), 1, i % 2 ? "ffdf97" : "ff9994");
    }
  }

  for (const [x, y, w, h] of scene.islands) {
    for (let a = -w; a <= w; a++) {
      const b = Math.round(h * Math.sqrt(1 - a * a / (w * w))) + rand(3);
      rect(x + a, y - b, 1, b, tone("254f78", "39264d", "120d36"));
      rect(x + a, y - b, 1, rand(4) + 2, tone("50919a", "935268", "444170"));
      dot(x + a, y, white);
      if (a % 3 === 0) {
        oval(x + a, y - b, 5, 4, tone("126357", "35254b", "0d1545"));
        oval(x + a - 1, y - b - 2, 4, 2, tone("439e55", "65395a", "283b73"));
      }
    }
  }
  if (night) {
    for (let i = 0; i < 49; i++) {
      rect(width - 130 + light(130), 49 + light(5), 1 + light(3), 1, i % 2 ? "ffe1a1" : "ffab59");
    }
  }

  // 灯台と岬
  if (night) {
    rect(tower - 11, 18, 23, 2, "876ca3");
    rect(tower - 7, 17, 15, 4, "d88f93");
    rect(tower - 6, 18, 13, 2, "ffe38a");
  }
  const ink = sunset ? "432544" : "26385e";
  for (let i = 0; i < 20; i++) {
    const w = 4 + Math.floor(i / 7);
    rect(tower - w, 22 + i, 2 * w + 1, 1, ink);
    rect(tower - w + 1, 22 + i, w * 2 - 1, 1, tone("a1c1df", "bc7286", "7b6dbc"));
    rect(tower - w + 1, 22 + i, w + 1, 1, sunset ? "ffe39c" : white);
  }
  rect(tower - 5, 30, 11, 4, "ef3b32");
  rect(tower + 2, 30, 4, 4, "ab2641");
  rect(tower - 1, 24, 2, 3, ink);
  rect(tower - 1, 37, 3, 5, ink);
  rect(tower - 4, 16, 9, 6, ink);
  rect(tower - 3, 17, 7, 4, tone("ffdb55", "fff6af", "fff673"));
  rect(tower - 1, 17, 1, 4, ink);
  rect(tower - 6, 15, 13, 2, ink);
  rect(tower - 4, 13, 9, 3, "ef3b32");
  rect(tower - 2, 12, 5, 1, "ef3b32");
  rect(tower, 9, 1, 4, ink);
  rect(tower - 6, 21, 13, 2, ink);
  for (let x = scene.grove[0]; x < scene.grove[1]; x += 4) {
    oval(x, 45 + rand(5), 6, 4, tone("175864", "35214b", "132549"));
    oval(x - 1, 43 + rand(4), 5, 3, tone("428447", "643453", "215864"));
  }

  // 夕方は帰港する一隻だけ残し、夜は沖の漁船の灯りを波に映す。
  if (night) {
    const [x, y] = scene.fishingBoat;
    rect(x - 9, y, 19, 2, "090d31");
    rect(x - 7, y + 2, 15, 1, "090d31");
    rect(x - 8, y, 17, 1, "a6a3ce");
    rect(x - 4, y - 5, 7, 5, "19183c");
    rect(x - 5, y - 5, 9, 1, "bab5e3");
    rect(x - 1, y - 9, 1, 4, "151330");
    dot(x - 1, y - 9, "ff625e");
    rect(x - 3, y - 4, 2, 2, "ffb14c");
    rect(x, y - 4, 2, 2, "fff2a6");
    rect(x + 6, y - 3, 1, 3, "171538");
    rect(x + 5, y - 3, 3, 1, "ffbc47");
    dot(x + 6, y - 3, white);
    rect(x - 4, y + 3, 7, 1, "ffca75");
    rect(x + 5, y + 4, 3, 1, "ffc363");
    rect(x - 2, y + 6, 4, 1, "f58e65");
    rect(x - 5, y + 9, 3, 1, "cc7092");
  } else {
    const yachts = sunset ? [scene.returningYacht] : scene.yachts;
    for (const [x, y] of yachts) {
      rect(x - 8, y, 17, 2, sunset ? "311e46" : "164477");
      rect(x - 6, y + 2, 13, 1, sunset ? "311e46" : "164477");
      rect(x, y - 12, 1, 12, "173c6c");
      for (let a = 0; a < 9; a++) {
        const w = 1 + Math.floor(a * 0.6);
        rect(x - w, y - 10 + a, w, 1, sunset ? "ffdf89" : white);
      }
      rect(x + 1, y - 12, 4, 2, "f43b36");
      rect(x - 10, y + 3, 22, 1, white);
    }
  }

  // 手前のみかん畑
  for (const [x, y] of scene.trees) {
    for (let a = 0; a < 34; a++) {
      const cx = x + rand(70) - 35, cy = y + rand(33) - 16;
      oval(cx, cy, 11, 9, tone("11494f", "282041", "070929"));
      oval(cx, cy - 2, 10, 8, tone("187249", "3c2845", "0e2549"));
      oval(cx - 2, cy - 5, 8, 5, tone("59ab34", "583648", "145366"));
      oval(cx - 4, cy - 7, 4, 2, tone("a3d939", "965240", "429878"));
      for (let i = 0; i < 12; i++) dot(cx + rand(15) - 9, cy - rand(8), tone("c0df43", "ed9f37", "7ca75a"));
    }
  }
  for (const [x, y, r] of scene.fruit) {
    oval(x, y, r, r - 1, "60372a");
    oval(x, y, r - 1, r - 2, "ed540b");
    oval(x - 1, y - 1, r - 2, r - 3, "ff9e12");
    oval(x - 2, y - 2, 2, 1, "ffeb6c");
    rect(x - 1, y - r, 2, 3, "593724");
    oval(x + 3, y - r, 4, 2, "134137");
    oval(x + 4, y - r - 1, 3, 1, "77b62b");
  }
  return pixels;
}

// 追加ライブラリを使わず、RGBA の各行をフィルターなしの PNG にまとめる。
function png(width, pixels) {
  function uint(value) {
    const bytes = Buffer.alloc(4);
    bytes.writeUInt32BE(value);
    return bytes;
  }

  function chunk(type, data) {
    const body = Buffer.concat([Buffer.from(type), data]);
    return Buffer.concat([uint(data.length), body, uint(crc32(body))]);
  }

  const rows = [];
  for (let i = 0; i < HEIGHT; i++) {
    rows.push(Buffer.of(0), pixels.subarray(i * width * 4, (i + 1) * width * 4));
  }
  return Buffer.concat([
    Buffer.from("89504e470d0a1a0a", "hex"),
    chunk("IHDR", Buffer.concat([uint(width), uint(HEIGHT), Buffer.of(8, 6, 0, 0, 0)])),
    chunk("IDAT", deflateSync(Buffer.concat(rows), { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

for (const scene of scenes) {
  for (const [period, name] of Object.entries(scene.files)) {
    const pixels = draw(scene, period);
    fs.writeFileSync(path.join(OUT, name + ".png"), png(scene.width, pixels));
  }
}
