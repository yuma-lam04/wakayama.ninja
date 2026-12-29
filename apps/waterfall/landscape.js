// Blender の XYZ を Three.js の XZ 平面に移し、1単位を1mとする。
function createLandscape(THREE) {
  const group = new THREE.Group();
  const clock = { value: 0 };
  const textureLoader = new THREE.TextureLoader();

  // 背景の頂点は距離マップの画素中心に置く。0.5～512m を対数で保存している。
  function terrain(bytes) {
    const width = 384;
    const height = 192;
    if (bytes.length !== width * height) throw new Error("距離データのサイズが異なります");
    const geometry = new THREE.PlaneGeometry(1, 1, width, height + 1);
    const { position, uv } = geometry.attributes;
    const distance = new Float32Array(position.count);
    for (let i = 0; i < position.count; i++) {
      const row = Math.floor(i / (width + 1));
      const col = i % (width + 1);
      const u = (col + 0.5) / width;
      const v = THREE.MathUtils.clamp(1 - (row - 0.5) / height, 0, 1);
      const yaw = (u - 0.5) * 2 * Math.PI;
      const pitch = (v - 0.5) * Math.PI;
      const y = THREE.MathUtils.clamp(height - row, 0, height - 1);
      const r = 0.5 * 2 ** (bytes[y * width + (col % width)] / 25.5);
      const flat = r * Math.cos(pitch);
      position.setXYZ(i, flat * Math.sin(yaw), r * Math.sin(pitch), -flat * Math.cos(yaw));
      uv.setXY(i, u, v);
      distance[i] = r;
    }
    geometry.setAttribute("radius", new THREE.BufferAttribute(distance, 1));
    return geometry;
  }

  async function load(name, eye) {
    const [texture, bytes] = await Promise.all([
      textureLoader.loadAsync(name + ".webp"),
      fetch(name + ".bin").then(response => {
        if (!response.ok) throw new Error("距離データを取得できません");
        return response.arrayBuffer();
      }),
    ]);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = THREE.RepeatWrapping;
    // 深さが急変する木の縁でも、元の撮影位置ではパノラマの輪郭を保つ。
    const material = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: { panorama: { value: texture } },
      vertexShader: `
        attribute float radius;
        varying vec3 projected;
        void main() {
          projected = vec3(uv, 1.) * radius;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        }`,
      fragmentShader: `
        uniform sampler2D panorama;
        varying vec3 projected;
        void main() {
          gl_FragColor = texture2D(panorama, projected.xy / projected.z);
          #include <colorspace_fragment>
        }`,
    });
    const mesh = new THREE.Mesh(terrain(new Uint8Array(bytes)), material);
    mesh.position.copy(eye);
    return mesh;
  }

  // ノイズは初期化時に一度だけ作る。毎フレーム変えるのは経過時間のみ。
  let seed = 133;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const pixels = Uint8Array.from({ length: 256 * 256 }, () => random() * 256);
  const noise = new THREE.DataTexture(pixels, 256, 256, THREE.RedFormat);
  noise.wrapS = noise.wrapT = THREE.RepeatWrapping;
  noise.magFilter = noise.minFilter = THREE.LinearFilter;
  noise.needsUpdate = true;
  const common = `
    uniform sampler2D field;
    uniform float seconds;
    float grain(vec2 p) { return texture2D(field, (p + .5) / 256.).r; }
    float turbulence(vec2 p) {
      return .47 * grain(p) + .28 * grain(p * 2.09 + 3.4)
           + .16 * grain(p * 4.3 + 6.1) + .09 * grain(p * 9.1);
    }`;
  const uniforms = { seconds: clock, field: { value: noise } };

  // 3本の流路に厚みを持たせ、岩盤を境に水を前方・左右へ散らす。
  const coords = [];
  const flow = [];
  const indices = [];
  const paths = [[-5.12, 0.84, 0.13], [-1.18, 1.98, 0], [4.04, 1.24, -0.19]];
  const ease = (x, from, to) => THREE.MathUtils.smoothstep(x, from, to);
  for (let layer = 0; layer < 4; layer++) {
    paths.forEach(([x0, half, lift], k) => {
      const start = coords.length / 3;
      const side = [0, -1, 1, 0.3][layer];
      const phase = 1.83 * k + layer * 4.3;
      for (let row = 0; row <= 200; row++) {
        const d = row * 133.6 / 200;
        const hit = ease(d, [62, 60, 58][k], 77);
        const spread = hit * 0.42 + ease(d, 61, 128) * 0.58;
        const merge = ease(Math.sqrt(d), 0.4, 4.85);
        const x = x0 * (1 - [0.61, 0.46, 0.63][k] * merge)
          + side * (half * 0.56 + 0.7 * merge)
          + ([-4.5, 0.6, 4.4][k] + 2.7 * side) * spread
          + Math.sin(phase + d * 0.19) * (0.1 + 0.67 * hit);
        const width = half * (layer === 0 ? 1.21 : 0.7)
          * (1 - 0.39 * merge + 0.51 * ease(d, 10, 59)) + spread * (2.44 + layer * 0.22);
        const z = 0.36 + Math.sqrt(d) + 5.6 * hit + 3.5 * spread + layer * (0.38 + spread);
        for (const sign of [-1, 1]) {
          coords.push(x, 133.18 + lift - d, z);
          flow.push(sign * width, phase, layer, sign);
        }
        if (row) {
          const a = start + (row - 1) * 2;
          indices.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
        }
      }
    });
  }
  const shape = new THREE.BufferGeometry();
  shape.setIndex(indices);
  shape.setAttribute("position", new THREE.Float32BufferAttribute(coords, 3));
  shape.setAttribute("flow", new THREE.Float32BufferAttribute(flow, 4));
  const falls = new THREE.Mesh(shape, new THREE.ShaderMaterial({
    uniforms, transparent: true, side: THREE.DoubleSide, depthWrite: false,
    vertexShader: common + `
      attribute vec4 flow;
      varying vec4 stream;
      void main() {
        vec3 p = position;
        float d = max(0., 133.18 - p.y);
        float hit = smoothstep(58., 74., d);
        float t = seconds * (1. + flow.z * .045);
        float travel = sqrt(d + .8) * 4.52 - t * 7.8;
        float drift = grain(vec2(flow.y + 5., travel * .52)) - .5;
        p.x += flow.x + drift * (.27 + .7 * d / 133. + 2.49 * hit);
        p.z += flow.x * .23 * sin(flow.y) + drift * (.75 + hit);
        stream = vec4(flow.w, travel, flow.y, flow.z);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
      }`,
    fragmentShader: common + `
      varying vec4 stream;
      void main() {
        float d = stream.y + seconds * (1. + stream.w * .045) * 7.8;
        float hit = smoothstep(34., 40., d);
        vec2 f = vec2(stream.x * (2.6 + hit * 1.3) + stream.z * 5., stream.y);
        float billow = turbulence(f * vec2(.45, .76));
        f.x += (billow - .5) * (.88 + hit * 2.6);
        float water = turbulence(f * vec2(.86, 2.78));
        float threads = turbulence(f * vec2(2.8, 1.08));
        float foam = mix(mix(water, threads, .31), billow, .31);
        float boundary = abs(stream.x) + (.49 - water) * (1.12 + 1.4 * hit);
        float edge = 1. - smoothstep(.27, 1., boundary);
        float a = edge * smoothstep(.16 + .09 * hit, .62, foam);
        a *= (stream.w < .5 ? 1. : .61) * (1. - hit * .44);
        a *= 1. - smoothstep(47.2, 53., d + 2. * (1. - water));
        vec3 tint = mix(vec3(.16, .25, .31), vec3(1., 1., 1.), smoothstep(.225, .64, foam));
        gl_FragColor = vec4(tint, a);
        #include <colorspace_fragment>
      }`,
  }));
  falls.material.forceSinglePass = true;
  falls.renderOrder = 1;
  group.add(falls);

  // 霧の濃さと流れる速さを変えて、岩に当たった場所から水煙を広げる。
  const vapor = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `
      varying vec2 coord;
      varying float phase;
      void main() {
        coord = uv;
        phase = modelMatrix[3].x;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: common + `
      varying vec2 coord;
      varying float phase;
      void main() {
        vec2 p = 2. * coord - 1.;
        vec2 wind = vec2(.33, .69) * seconds;
        float cloud = turbulence(p * 3. - wind + phase);
        float cloudlets = turbulence(p * 9. - wind * 2. + cloud * 3.);
        float mask = 1. - smoothstep(.07, 1., length(p) + (.5 - cloud) * .45);
        gl_FragColor = vec4(.84, .91, .96, mask * cloud * cloudlets * 1.48);
        #include <colorspace_fragment>
      }`,
  });
  const plane = new THREE.PlaneGeometry();
  for (const [x, y, z, w, h] of [
    [-7, 3, 24, 29, 15], [6, 4, 25, 28, 21], [-1, 6, 24, 35, 20],
    [1, 3, 27, 39, 19], [-3, 3, 31, 35, 22], [4, 6, 31, 42, 25],
    [1, 11, 21, 30, 31], [-6, 26, 20, 17, 42], [7, 39, 20, 15, 39],
    [-2, 66, 13, 20, 15], [2, 62, 14, 19, 19], [4, 55, 16, 21, 24],
  ]) {
    const mist = new THREE.Mesh(plane, vapor);
    mist.position.set(x, y, z);
    mist.scale.set(w, h, 1);
    mist.renderOrder = 3;
    group.add(mist);
  }

  // 飛沫は中腹と滝壺から放物線を描く。数千粒を一度に描画する。
  const drops = new THREE.BufferGeometry();
  const seeds = Float32Array.from({ length: 3600 * 3 }, random);
  drops.setAttribute("position", new THREE.BufferAttribute(seeds, 3));
  const spray = new THREE.Points(drops, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `
      uniform float seconds;
      varying float alpha;
      void main() {
        bool upper = position.y < .65;
        float age = fract(position.x + seconds / (upper ? 3.8 : 2.));
        float dx = position.z * 2. - 1.;
        vec3 p = upper
          ? vec3(dx * (2. + age * 12.), 72. - age * (1. + age) * 38., 9. + age * 10.)
          : vec3(dx * (8. + age * 7.), 4. + 13. * age - 19.6 * age * age, 17. + age * 10.);
        p.z += position.y * 6.;
        vec4 eye = modelViewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * eye;
        gl_PointSize = clamp((55. + 95. * position.x) / -eye.z, 1., 4.);
        alpha = sin(age * 3.14159) * .66;
      }`,
    fragmentShader: `
      varying float alpha;
      void main() {
        gl_FragColor = vec4(.88, .94, 1., alpha * (1. - smoothstep(.21, .5, distance(gl_PointCoord, vec2(.5)))));
        #include <colorspace_fragment>
      }`,
  }));
  spray.frustumCulled = false;
  spray.renderOrder = 2;
  group.add(spray);
  return { group, load, clock };
}
