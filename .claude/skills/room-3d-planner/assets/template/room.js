/* Room model built from the measurements in config.js.
   Plan units are feet: x runs left to right, z runs from the back wall to the front edge.
   The whole model is scaled to metres, which .glb files use.
   Furniture is drawn where it stands in a 16'6" x 17'4" reference room; fit.js then moves it into the real one. */
(function () {
  "use strict";
  const { THREE, OrbitControls, GLTFExporter, RoundedBoxGeometry, RoomEnvironment, mergeGeometries } = window.Lib3D;
  const { parts: PARTS, styles: STYLES } = window.RoomStyles;
  const $ = (id) => document.getElementById(id);
  const M = 0.3048;
  const inch = (n) => n / 12;
  const feet = (n) => {
    const all = Math.max(Math.round(n * 12), 1), f = Math.floor(all / 12), i = all % 12;
    return (f ? f + "′" : "") + (i || !f ? i + "″" : "");
  };

  const C = window.RoomConfig;
  const toInch = (n) => Math.round(n * 12) / 12;
  const T = inch(4.5), TB = 0.5, DOOR_H = 7, EYE = 5.4;   // partition, bathroom wall, door height, eye level
  const COL = 1, BAY = C.room.width, DEPTH = C.room.depth;
  const BATH_W = C.bath.width, BATH_D = C.bath.depth;
  const H = C.height, PAIR = C.rooms !== 1, VD = C.veranda;
  const HALF = COL + BAY + COL / 2;     // centre line of the wall between the rooms
  const W = 2 * HALF;                   // mirror width; the right room is the left one reflected
  const E = PAIR ? W : HALF + COL / 2;  // what is really built
  const BZ = BATH_D + TB;               // where the bedroom starts
  const FRONT = BZ + DEPTH, D = FRONT + VD;
  const SIDE = DEPTH >= 17.3 ? 5 : toInch(DEPTH * 0.2885);   // floor-to-ceiling side glass next to the front
  const Z1 = BATH_D - 0.5, Z2 = FRONT - SIDE - COL;          // back edges of the pillars
  const ENTRY_W = 3.5, BDOOR_W = 2.5;   // both doors start at the back wall
  const LEDGE = 1.4;                    // floor slab behind the back edge
  const PL = HALF - T / 2, IN = PL - BATH_W, OUT = IN - TB;   // room face of the partition; bathroom side wall, inner and outer face
  const FIBRE_X = HALF - 0.8;           // front face of the wall behind the beds
  // Positions in the reference room, carried over in proportion
  const px = (x) => COL + (x - COL) * BAY / 16.5, pz = (z) => BZ + (z - 6.5) * DEPTH / 17.333;

  const state = { view: "overview", height: H, dims: false, sizes: false, open: false, furniture: true, person: false, guess: false,
    evening: false, points: false, invert: true, side: 0, mix: readMix() };
  if (C.title) { document.title = C.title; document.querySelector("h1").textContent = C.title; }
  /* The mix is kept in the address, so a reload or a copied link brings it back */
  function readMix() {
    const mix = { ...(STYLES[C.style] || STYLES[1]) };
    delete mix.name;
    for (const [k, v] of new URLSearchParams(location.hash.slice(1))) if (PARTS[k] && PARTS[k].options[v]) mix[k] = v;
    return mix;
  }
  const pick = (part) => PARTS[part].options[state.mix[part]];
  const flush = () => state.mix.pillars === "flush";
  const innerX = () => (flush() ? COL : 0.69);   // room-side face of the outer wall
  const calm = matchMedia("(prefers-reduced-motion: reduce)");

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: $("stage"), antialias: true });
  } catch (e) { $("fail").hidden = false; return; }
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#eef0ee");
  const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 300);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = !calm.matches;
  controls.dampingFactor = 0.09;

  const sky = new THREE.HemisphereLight("#ffffff", "#cfc6b6", 1.9);
  scene.add(sky);
  const sun = new THREE.DirectionalLight("#fff3df", 2.3);
  const REACH = Math.max(E, D) / 36;
  sun.position.set(E / 2 * M - 10.5 * REACH, 15 * REACH, D / 2 * M + 11.5 * REACH);
  sun.target.position.set(E / 2 * M, 0, D / 2 * M);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -11 * REACH, right: 11 * REACH, top: 11 * REACH, bottom: -11 * REACH, near: 1, far: 45 * REACH });
  sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);

  /* Evening lights for Style 2, in feet for the left room and mirrored for the right.
     They only light the scene; the visible fittings are built with the furniture. */
  const rig = new THREE.Group(), sitLights = [];
  rig.visible = false;
  scene.add(rig);
  for (const flip of PAIR ? [false, true] : [false]) {
    const at = (x, y, z) => new THREE.Vector3((flip ? W - x : x) * M, y * M, z * M);
    const spot = (from, to, cd, angle, color) => {
      const l = new THREE.SpotLight(color, cd, 0, angle, 1, 2);
      l.position.copy(at(...from)); l.target.position.copy(at(...to));
      rig.add(l, l.target);
      return l;
    };
    const key = spot([px(6.5), H - 0.1, pz(13.5)], [px(7.5), 0, pz(14)], 30 * Math.min(Math.max(BAY * DEPTH / 286, 0.6), 2.2), 1.25, "#ffe6c8");
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.normalBias = 0.03;
    key.shadow.camera.near = 0.2;
    for (const z of [8.6, 14.05, 20].map(pz)) spot([FIBRE_X - 1.5, H - 0.1, z], [FIBRE_X + 0.1, 1.5, z], 24, 0.85, "#ffd5a3");
    for (const [x, y, z, cd, reach] of [[(COL + OUT) / 2, 7.6, BATH_D / 2, 7, 3.4], [(IN + PL) / 2, 7.4, BATH_D / 2, 8, 3.2], [3.6, 5.2, 20.8, 7, 4], ...(VD ? [[HALF / 2, 6.6, FRONT + VD / 2, 15, 8]] : [])]) {
      const l = new THREE.PointLight("#ffdcb2", cd, reach, 2);
      l.position.copy(at(x, y, z));
      if (z === 20.8) sitLights.push([l, flip]);
      rig.add(l);
    }
  }

  /* Floor finishes, drawn once to canvas */
  function texture(size, feet, draw) {
    const c = document.createElement("canvas");
    c.width = c.height = size;
    draw(c.getContext("2d"), size);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1 / feet, 1 / feet);
    t.anisotropy = 8;
    return t;
  }
  const planks = (hue, sat, light) => texture(1024, 8, (g, s) => {
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const n = 16, w = s / n;
    for (let i = 0; i < n; i++) {
      const cut = rnd() * s;
      for (const [y, h] of [[0, cut], [cut, s - cut]]) {
        g.fillStyle = `hsl(${hue + rnd() * 4} ${sat + rnd() * 8}% ${light + rnd() * 9}%)`;
        g.fillRect(i * w, y, w, h);
        g.fillStyle = "rgb(70 45 25 / .35)";
        g.fillRect(i * w, y, w, 2);
      }
      for (let k = 0; k < 9; k++) {
        g.fillStyle = `rgb(80 50 25 / ${0.03 + rnd() * 0.06})`;
        g.fillRect(i * w + rnd() * w, 0, 1 + rnd() * 2, s);
      }
      g.fillStyle = "rgb(70 45 25 / .4)";
      g.fillRect(i * w, 0, 2, s);
    }
  });
  const wood = planks(29, 34, 54);
  const seeded = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // Large polished tiles, 2 feet 8 inches square, with faint veins
  const beige = texture(1024, 16 / 3, (g, s) => {
    const rnd = seeded(11), n = s / 2;
    for (const [x, y] of [[0, 0], [n, 0], [0, n], [n, n]]) {
      g.save(); g.beginPath(); g.rect(x, y, n, n); g.clip();
      g.fillStyle = `hsl(37 ${38 + rnd() * 5}% ${77 + rnd() * 3}%)`; g.fillRect(x, y, n, n);
      for (let k = 0; k < 9; k++) {
        g.strokeStyle = k % 2 ? `rgb(255 250 238 / ${0.1 + rnd() * 0.22})` : `rgb(150 112 66 / ${0.05 + rnd() * 0.11})`;
        g.lineWidth = 1 + rnd() * 7;
        g.beginPath();
        let px = x + rnd() * n, py = y - 20;
        g.moveTo(px, py);
        while (py < y + n + 20) { px += (rnd() - 0.35) * 90; py += 30 + rnd() * 60; g.lineTo(px, py); }
        g.stroke();
      }
      g.restore();
    }
    g.fillStyle = "#b49a74";
    for (const k of [0, n]) { g.fillRect(k, 0, 3, s); g.fillRect(0, k, s, 3); }
  });
  const chips = texture(1024, 5, (g, s) => {
    const rnd = seeded(5), tones = ["#b4694f", "#d9a58e", "#8c8178", "#c9b79c", "#6f4a40", "#f7efe6"];
    g.fillStyle = "#eadfd3"; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 1500; i++) {
      const x = rnd() * s, y = rnd() * s, a = 2 + rnd() * 8;
      g.fillStyle = tones[Math.floor(rnd() * tones.length)];
      g.beginPath();
      for (let k = 0; k < 5; k++) g.lineTo(x + Math.cos(k * 1.26) * a * (0.6 + rnd() * 0.6), y + Math.sin(k * 1.26) * a * (0.6 + rnd() * 0.6));
      g.fill();
    }
  });
  const grid = (feet, base, line) => texture(256, feet, (g, s) => {
    g.fillStyle = base; g.fillRect(0, 0, s, s);
    g.fillStyle = line; g.fillRect(0, 0, s, 3); g.fillRect(0, 0, 3, s);
  });
  // Picture for the wall: ridgelines below a snow peak
  const hills = texture(512, 1, (g, s) => {
    const sky = g.createLinearGradient(0, 0, 0, s);
    sky.addColorStop(0, "#9db8c4"); sky.addColorStop(1, "#f0dfc4");
    g.fillStyle = sky; g.fillRect(0, 0, s, s);
    const ridge = (color, pts) => {
      g.fillStyle = color; g.beginPath(); g.moveTo(0, s);
      pts.forEach(([x, y]) => g.lineTo(x * s, y * s));
      g.lineTo(s, s); g.fill();
    };
    ridge("#f7f5f0", [[0, .52], [.14, .44], [.24, .47], [.4, .27], [.47, .33], [.55, .24], [.68, .4], [.8, .36], [1, .5]]);
    ridge("#a9bcc2", [[0, .6], [.2, .53], [.4, .6], [.6, .5], [.82, .58], [1, .54]]);
    ridge("#6f8f93", [[0, .7], [.25, .63], [.5, .71], [.75, .62], [1, .69]]);
    ridge("#3f6160", [[0, .82], [.3, .75], [.55, .83], [.8, .76], [1, .81]]);
    ridge("#2a4442", [[0, .93], [.35, .87], [.7, .94], [1, .89]]);
  });
  hills.repeat.set(1, 1);
  const mat = (color, more) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...more });
  const MAT = {
    wall: mat("#f1ede5"), bath: mat("#b8917a"), column: mat("#a3a7a2"), slab: mat("#b9bdb8"),
    wood: mat("#ffffff", { map: wood, roughness: 0.6 }),
    tile: mat("#ffffff", { map: grid(1, "#dfe5e4", "#b7c1bf"), roughness: 0.4 }),
    deck: mat("#ffffff", { map: grid(2, "#cfcdc5", "#b3b1a8") }),
    glass: mat("#a9d6e2", { transparent: true, opacity: 0.3, roughness: 0.05, depthWrite: false, side: THREE.DoubleSide }),
    frame: mat("#2c2f2e", { roughness: 0.5, metalness: 0.3 }),
    ceiling: mat("#f6f4ef", { side: THREE.DoubleSide }),
    paint: mat("#f1ede5"), pillar: mat("#a3a7a2"), bathPaint: mat("#b8917a"), doorPanel: mat("#94694a", { roughness: 0.7 }),
    woodPale: mat("#ffffff", { map: planks(35, 34, 72), roughness: 0.6 }),
    terrazzo: mat("#ffffff", { map: chips, roughness: 0.35 }),
    stone: mat("#ffffff", { map: grid(2, "#a4a8a9", "#8b8f91"), roughness: 0.55 }),
    gloss: mat("#ffffff", { map: beige, roughness: 0.12 }),
    deckWood: mat("#b99b7c", { map: wood }), deckStone: mat("#ffffff", { map: grid(2, "#cfcdc5", "#b3b1a8") }),
    deckSlate: mat("#ffffff", { map: grid(2, "#858a8b", "#6f7475") }), deckTerracotta: mat("#ffffff", { map: grid(1, "#c08a6c", "#d9c4b2") }),
    grass: mat("#7d9a5b", { roughness: 1 }), shrub: mat("#587a4d", { roughness: 1 }), shrub2: mat("#7c9a5f", { roughness: 1 }), soil: mat("#54402f", { roughness: 1 }),
    gravel: mat("#b9b4aa", { roughness: 1 }), flame: mat("#ffb347", { emissive: "#ff8a1f", emissiveIntensity: 1.6 }),
    guess: mat("#d6a53f"), person: mat("#4b5350"),
    linen: mat("#f6f3ec", { roughness: 0.95 }), cloth: mat("#5f7a78", { roughness: 0.95 }), wool: mat("#c9a35f", { roughness: 1 }),
    oak: mat("#a87b52", { roughness: 0.65 }), walnut: mat("#6b4a33", { roughness: 0.6 }), panel: mat("#94694a", { roughness: 0.7 }),
    chair: mat("#b9a88c", { roughness: 0.95 }), rug: mat("#d8cdb8", { roughness: 1 }), rugEdge: mat("#5f7a78", { roughness: 1 }),
    curtain: mat("#e6dcc8", { roughness: 1, side: THREE.DoubleSide }), screen: mat("#15181a", { roughness: 0.25 }),
    white: mat("#fafaf8", { roughness: 0.25 }), metal: mat("#8d918f", { roughness: 0.3, metalness: 0.6 }),
    mirror: mat("#c9d8dc", { roughness: 0.08, metalness: 0.35 }), leaf: mat("#4f7a4c", { roughness: 0.8, side: THREE.DoubleSide }), pot: mat("#c2b8a6"),
    glow: mat("#fff1d2", { emissive: "#ffdf9e", emissiveIntensity: 0.9 }), door: mat("#7a5438", { roughness: 0.6 }),
    // Style 2
    mirror2: mat("#cfdadb", { roughness: 0.15 }), paint2: mat("#e2d7c6"), green2: mat("#68776c"), wood2: mat("#c9ad94", { map: wood, roughness: 0.6 }),
    fibre: mat("#94705a", { roughness: 0.75 }), rust: mat("#a8644a", { roughness: 0.95 }), oat: mat("#cdbfa8", { roughness: 0.95 }),
    smoke: mat("#4a372b", { roughness: 0.6 }), cane: mat("#c8a877", { roughness: 0.9 }), moss: mat("#6d7a63", { roughness: 0.95 }),
    strip: mat("#ffe3b3", { emissive: "#ffc070", emissiveIntensity: 1 }),
    art: mat("#ffffff", { map: hills }),
  };
  Object.keys(MAT).forEach((k) => { MAT[k].name = k; });

  const root = new THREE.Group();
  root.name = C.title || "Room plan";
  root.scale.setScalar(M);
  scene.add(root);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.ShadowMaterial({ opacity: 0.13 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.62 * M;
  ground.receiveShadow = true;
  scene.add(ground);

  let dirty = true;
  let shell, ceiling, solids = [], gates = [], tall = [], sliders = [], leaves = [], slide = 0;

  function box(parent, name, x0, x1, y0, y1, z0, z1, material, block) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), material);
    m.name = name;
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    m.castShadow = material !== MAT.glass;
    m.receiveShadow = true;
    parent.add(m);
    if (block) solids.push([x0, x1, z0, z1]);
    return m;
  }
  function floor(name, x0, x1, z0, z1, y, material) {
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0);
    // UVs in feet, so planks and tiles come out at true size
    const uv = g.attributes.uv, p = g.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) + (x0 + x1) / 2, p.getY(i) - (z0 + z1) / 2);
    const m = new THREE.Mesh(g, material);
    m.name = name;
    m.rotation.x = -Math.PI / 2;
    m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
    m.receiveShadow = true;
    shell.add(m);
  }
  function pane(name, x0, x1, z0, z1, h) {
    const g = new THREE.Group(), f = 0.14, along = x1 - x0 > z1 - z0;
    g.name = name;
    box(g, "glass", x0, x1, f, h - f, z0 + (along ? 0.05 : 0), z1 - (along ? 0.05 : 0), MAT.glass);
    box(g, "frame bottom", x0, x1, 0, f, z0, z1, MAT.frame);
    box(g, "frame top", x0, x1, h - f, h, z0, z1, MAT.frame);
    if (along) {
      box(g, "frame", x0, x0 + f, f, h - f, z0, z1, MAT.frame);
      box(g, "frame", x1 - f, x1, f, h - f, z0, z1, MAT.frame);
    } else {
      box(g, "frame", x0, x1, f, h - f, z0, z0 + f, MAT.frame);
      box(g, "frame", x0, x1, f, h - f, z1 - f, z1, MAT.frame);
    }
    shell.add(g);
    return g;
  }

  const envMap = (() => {
    const gen = new THREE.PMREMGenerator(renderer), t = gen.fromScene(new RoomEnvironment(), 0.04).texture;
    gen.dispose();
    return t;
  })();
  for (const k of ["metal", "walnut", "oak", "fibre", "panel", "mirror", "mirror2"]) { MAT[k].envMap = envMap; MAT[k].envMapIntensity = 0; }

  /* Paints the shared materials with the chosen colours */
  function dress() {
    const f = pick("fabric"), t = pick("finish"), a = pick("accentColor"), paint = (k, c) => MAT[k].color.set(c);
    paint("paint", pick("wall").color); paint("bathPaint", pick("bath").color);
    paint("pillar", state.mix.pillars === "concrete" ? "#a3a7a2" : pick("wall").color);
    paint("cloth", f.color); paint("rugEdge", f.color); paint("wool", f.second); paint("chair", f.soft); paint("rug", f.rug); paint("curtain", f.curtain);
    paint("oak", t.color); paint("walnut", t.dark); paint("door", t.door); paint("doorPanel", t.doorPanel); paint("metal", t.metal);
    paint("fibre", a.color); paint("panel", a.color);
    const shine = (k, on, metalness, rough, matt) => { MAT[k].metalness = on ? metalness : 0; MAT[k].roughness = on ? rough : matt; MAT[k].userData.env = on ? 1 : 0; };
    shine("walnut", t.metallic, 0.75, 0.32, 0.6); shine("oak", t.metallic, 0.25, 0.35, 0.65);
    shine("fibre", a.metal, 0.6, 0.36, 0.75); shine("panel", a.metal, 0.6, 0.36, 0.7);
    MAT.metal.userData.env = 0.9; MAT.mirror.userData.env = MAT.mirror2.userData.env = 0.6;
  }

  /* Mirror image for the polished floor: the scene seen from below the floor plane */
  const mirrorCam = new THREE.PerspectiveCamera(), mirrorMat = new THREE.Matrix4();
  const mirrorTarget = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
  MAT.gloss.onBeforeCompile = (sh) => {
    sh.uniforms.tMirror = { value: mirrorTarget.texture };
    sh.uniforms.mirrorMat = { value: mirrorMat };
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nuniform mat4 mirrorMat;\nvarying vec4 vMirror;")
      .replace("#include <project_vertex>", "#include <project_vertex>\nvMirror = mirrorMat * modelMatrix * vec4(position, 1.0);");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform sampler2D tMirror;\nvarying vec4 vMirror;")
      .replace("#include <opaque_fragment>", `#include <opaque_fragment>
        vec2 mUv = vMirror.xy / vMirror.w;
        vec3 seen = texture2D(tMirror, mUv).rgb * 0.36;
        seen += (texture2D(tMirror, mUv + vec2(0.0016, 0.0)).rgb + texture2D(tMirror, mUv - vec2(0.0016, 0.0)).rgb
          + texture2D(tMirror, mUv + vec2(0.0, 0.0024)).rgb + texture2D(tMirror, mUv - vec2(0.0, 0.0024)).rgb) * 0.16;
        float graze = pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 3.0);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, seen, 0.2 + 0.55 * graze);`);
  };
  const FLOOR_Y = 0.02 * M;
  function drawMirror() {
    const size = renderer.getDrawingBufferSize(new THREE.Vector2()).multiplyScalar(0.6).floor();
    if (mirrorTarget.width !== size.x || mirrorTarget.height !== size.y) mirrorTarget.setSize(size.x, size.y);
    const rot = new THREE.Matrix4().extractRotation(camera.matrixWorld), n = new THREE.Vector3(0, 1, 0);
    const from = camera.position.clone(), to = new THREE.Vector3(0, 0, -1).applyMatrix4(rot).add(from);
    from.y = 2 * FLOOR_Y - from.y; to.y = 2 * FLOOR_Y - to.y;
    mirrorCam.position.copy(from);
    mirrorCam.up.set(0, 1, 0).applyMatrix4(rot).reflect(n);
    mirrorCam.lookAt(to);
    mirrorCam.near = camera.near; mirrorCam.far = camera.far;
    mirrorCam.projectionMatrix.copy(camera.projectionMatrix);
    mirrorCam.projectionMatrix.elements[8] *= -1;   // the image is flipped sideways, so its off-centre shift is too
    mirrorCam.projectionMatrixInverse.copy(mirrorCam.projectionMatrix).invert();
    mirrorCam.updateMatrixWorld();
    mirrorMat.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(mirrorCam.projectionMatrix).multiply(mirrorCam.matrixWorldInverse);
    const hide = [ground, lines, outlines, ...under], was = hide.map((o) => o.visible);
    hide.forEach((o) => { o.visible = false; });
    renderer.setRenderTarget(mirrorTarget);
    renderer.clear();
    renderer.render(scene, mirrorCam);
    renderer.setRenderTarget(null);
    hide.forEach((o, i) => { o.visible = was[i]; });
  }
  let under = [], pieces = [];

  function build() {
    // Fitting needs full-height furniture, so a cut-away or empty view waits for one complete build
    if (!fits.has(fitKey()) && (state.view === "plan" || !state.furniture)) {
      const was = [state.view, state.furniture];
      state.view = "overview"; state.furniture = true; build();
      [state.view, state.furniture] = was;
    }
    if (shell) {
      root.remove(shell);
      shell.traverse((o) => o.geometry && o.geometry.dispose());
    }
    shell = new THREE.Group();
    shell.name = "Building";
    root.add(shell);
    solids = []; gates = []; tall = []; sliders = []; leaves = []; under = []; pieces = [];
    dress();
    stood = stoodBy.get(fitKey()) || [];
    // The plan view cuts the walls at 4 feet, as an architect's plan does
    const h = state.view === "plan" ? 4 : state.height;
    const mid = HALF, building = shell;
    const F = { wall: MAT.paint, column: MAT.pillar, bath: MAT.bathPaint, wood: MAT[pick("floor").material] };

    under.push(box(shell, "Floor slab", 0, E, -0.6, 0, -LEDGE, D, MAT.slab));
    for (const z of [Z1, Z2]) structure("Middle pillar", mid - COL / 2, mid + COL / 2, h, z, z + COL, F.column);
    for (const [a, b] of SPANS) structure("Partition", mid - T / 2, mid + T / 2, h, a, b, F.wall);

    ceiling = new THREE.Group();
    ceiling.name = "Ceiling";
    shell.add(ceiling);
    box(ceiling, "Ceiling", 0, E, h, h + 0.4, -LEDGE, FRONT, MAT.ceiling).castShadow = false;   // keeps daylight in the walk-through

    // The right room is the left one mirrored about the partition
    for (const flip of PAIR ? [false, true] : [false]) {
      const unit = new THREE.Group(), lists = [solids, gates, tall], from = lists.map((l) => l.length);
      unit.name = flip ? "Right room" : PAIR ? "Left room" : "Room";
      if (flip) { unit.scale.x = -1; unit.position.x = W; }
      building.add(unit);
      shell = unit;
      mirrored = flip;
      buildRoom(h, F);
      if (VD) buildVeranda(h);
      if (state.furniture) fitUnit(unit, from[0]);
      accentWall(h);
      lightFittings(h);
      if (state.furniture) hangingLights(h);
      settle(unit);
      shell = building;
      if (flip) lists.forEach((l, n) => { for (let i = from[n]; i < l.length; i++) l[i] = [W - l[i][1], W - l[i][0], l[i][2], l[i][3]]; });
    }
    if (again) { again = false; fits.delete(fitKey()); stoodBy.delete(fitKey()); build(); return; }
    root.updateMatrixWorld(true);
    applySlide();
    for (const [l, flip] of sitLights) {
      const at = spots().sit || [px(5), pz(20.8)];
      l.position.set((flip ? W - at[0] : at[0]) * M, 5.2 * M, at[1] * M);
    }
    listPieces();
    if (state.person) addPerson();
    ceiling.visible = state.view === "inside";
    drawLabels();
    dirty = true;
  }
  let mirrored = false;
  /* A named piece of furniture. Its size is read off the finished shape, so labels always match the model. */
  function piece(name, solid) {
    const g = group(name);
    g.userData = { size: true, solid };
    return g;
  }
  // Things standing on a piece, or beside it, that its size should leave out
  const LOOSE = /^(vase|stem|bud|bowl|teapot|cup|kettle|notebook|suitcase|lamp .*|shrub|flower)$/;
  const APART = { "Desk": /^chair/, "TV unit": /^television/, "Basin unit": /^(mirror|tap)/, "TV and panel": /^strip/ };
  /* Overall box of a piece in room feet; with a name, only that part of it */
  function boxOf(g, toUnit, part) {
    const b = new THREE.Box3(), one = new THREE.Box3();
    g.traverse((o) => {
      if (!o.isMesh || (part ? o.name !== part : LOOSE.test(o.name) || (APART[g.name] && APART[g.name].test(o.name)))) return;
      o.geometry.computeBoundingBox();
      b.union(one.copy(o.geometry.boundingBox).applyMatrix4(new THREE.Matrix4().multiplyMatrices(toUnit, o.matrixWorld)));
    });
    return b.isEmpty() ? null : b;
  }
  /* Where everything ends up, worked out once per combination */
  const fits = new Map(), LEAD = 0.3 * Math.max(0, DEPTH - 17.334);
  const fitKey = () => [state.mix.layout, state.mix.veranda, state.mix.pillars === "flush"].join();
  function fitUnit(unit, from) {
    unit.updateMatrixWorld(true);
    const toUnit = new THREE.Matrix4().copy(unit.matrixWorld).invert(), count = {}, groups = [];
    for (const g of [...unit.children]) {
      if (!g.isGroup || !g.userData.size) continue;
      const id = g.name + "#" + (count[g.name] = (count[g.name] || 0) + 1), b = boxOf(g, toUnit);
      if (!b) { g.removeFromParent(); continue; }
      const k = g.userData.solid ? boxOf(g, toUnit, g.userData.core) || b : null;
      groups.push([g, { id, name: g.name, box: [b.min.x, b.max.x, b.min.y, b.max.y, b.min.z, b.max.z], core: k && [k.min.x, k.max.x, k.min.z, k.max.z],
        zone: g.userData.set ? "set" : (b.min.z + b.max.z) / 2 > 23.83 ? "veranda" : "room" }]);
    }
    if (!fits.has(fitKey())) {
      const items = groups.map((q) => q[1]);
      if (VD && veranda()) POSTS.forEach(([x, z], i) => items.push({ id: "post" + i, name: "Light post", zone: "set", box: [x - 0.15, x + 0.15, 0, 2, z - 0.15, z + 0.15], core: [x - 0.15, x + 0.15, z - 0.15, z + 0.15] }));
      const plan = window.RoomFit.solve(items, {
        width: HALF, depth: D, walls: solids.slice(from).concat(solids.slice(0, from).filter((q) => q[0] < HALF)),
        dx: HALF - 18, dzBack: BZ - 6.5 + LEAD, dzFront: FRONT - 23.833, dzEdge: D - 35.833, glassFrom: Z2 + COL,
        area: { room: [innerX() - 0.05, FIBRE_X, BZ, FRONT - 0.42], veranda: [0.2, HALF - 0.1, FRONT + 0.3, D - 0.15] },
        keep: [[COL, COL + ENTRY_W, 0, ENTRY_W], [OUT - 1.4, OUT, 0, BDOOR_W], ...(VD ? [[PL * 0.3, PL * 0.7, FRONT, FRONT + 1.6]] : [])],
        start: [COL + Math.min(2.2, (OUT - COL) / 2), 2.4],
        // Each line is a place that must stay reachable: any one of its points will do
        goals: [[[OUT - 0.9, 1.25]], [0.35, 0.5, 0.65].map((k) => [PL * k, FRONT - 1]), ...(VD ? [[[PL / 2, FRONT + 1.2]]] : [])],
      });
      fits.set(fitKey(), plan);
      // Two beds that block the room give way to one
      if (!oneBed.has(fitKey()) && ![...plan.values()].some((p) => /^Queen/.test(p.name) && !p.drop)) { oneBed.add(fitKey()); again = true; }
    }
    const plan = fits.get(fitKey());
    for (const [g, it] of groups) {
      const p = plan.get(it.id);
      if (!p || p.drop) { g.traverse((o) => o.geometry && o.geometry.dispose()); g.removeFromParent(); continue; }
      if (p.sx !== 1 || p.sz !== 1) {
        g.scale.set(p.sx, 1, p.sz);
        for (const o of g.children) if (LOOSE.test(o.name)) { o.scale.x /= p.sx; o.scale.z /= p.sz; }   // vases keep their shape
      }
      g.position.x += p.dx + p.cx * (1 - p.sx); g.position.z += p.dz + p.cz * (1 - p.sz);
      it.now = [p.cx + p.dx, p.cz + p.dz, (it.box[1] - it.box[0]) * p.sx, (it.box[5] - it.box[4]) * p.sz];
    }
    if (!stoodBy.has(fitKey())) stoodBy.set(fitKey(), groups.map((q) => q[1]));
    stood = stoodBy.get(fitKey());
  }
  const stoodBy = new Map(), oneBed = new Set();
  let again = false;
  let stood = [];
  const leftOut = () => { const n = {}; for (const p of fits.get(fitKey()).values()) if (p.drop) n[p.name] = (n[p.name] || 0) + 1; return n; };
  function settle(unit) {
    unit.updateMatrixWorld(true);
    const toUnit = new THREE.Matrix4().copy(unit.matrixWorld).invert();
    for (const g of unit.children) {
      if (!g.isGroup || g.userData.keep || leaves.includes(g) || sliders.some((q) => q[0] === g)) continue;
      if (g.userData.size) {
        const b = boxOf(g, toUnit);
        if (!b) continue;
        if (!mirrored) pieces.push({ name: g.name, min: b.min.clone(), max: b.max.clone() });
        if (g.userData.solid) { const q = boxOf(g, toUnit, g.userData.core) || b; solids.push([q.min.x, q.max.x, q.min.z, q.max.z]); }
      }
      // One mesh per material in each piece keeps the scene quick on phones
      const back = new THREE.Matrix4().copy(g.matrixWorld).invert(), lots = new Map(), old = [];
      g.traverse((o) => {
        if (!o.isMesh) return;
        const key = o.material.uuid + o.castShadow;
        let geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
        for (const k of Object.keys(geo.attributes)) if (!["position", "normal", "uv"].includes(k)) geo.deleteAttribute(k);
        geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(back, o.matrixWorld));
        if (!lots.has(key)) lots.set(key, { material: o.material, cast: o.castShadow, geos: [] });
        lots.get(key).geos.push(geo);
        old.push(o);
      });
      old.forEach((o) => { o.geometry.dispose(); o.removeFromParent(); });
      for (const { material, cast, geos } of lots.values()) {
        const m = new THREE.Mesh(mergeGeometries(geos), material);
        geos.forEach((x) => x.dispose());
        m.name = g.name;
        m.castShadow = cast;
        m.receiveShadow = true;
        g.add(m);
      }
    }
  }
  const SPANS = [[0, Z1], [Z1 + COL, Z2], [Z2 + COL, FRONT]];
  function structure(name, x0, x1, h, z0, z1, material) {
    tall.push([x0, x1, z0, z1]);
    return box(shell, name, x0, x1, 0, h, z0, z1, material, true);
  }

  /* One room, in left-room coordinates */
  function buildRoom(h, F) {
    const guess = (m) => (state.guess ? MAT.guess : m);
    const mid = HALF, pl = PL;
    floor("Room floor", 0, mid, 0, FRONT, 0.02, F.wood);

    // Pillars showing: thin walls on their centreline. Flush: walls as deep as the pillars, level on both faces.
    const lx0 = flush() ? 0 : COL / 2 - T / 2, lx1 = flush() ? COL : COL / 2 + T / 2;
    if (flush() && !state.guess) structure("Outer wall, flush with pillars", lx0, lx1, h, ENTRY_W, Z2 + COL, F.wall);   // one piece, so no joints show
    else {
      for (const z of [Z1, Z2]) structure("Outer pillar", 0, COL, h, z, z + COL, F.column);
      structure("Outer wall", lx0, lx1, h, SPANS[1][0], SPANS[1][1], F.wall);
      structure("Wall beside entrance, assumed", lx0, lx1, h, ENTRY_W, Z1, guess(F.wall));
    }
    if (h > DOOR_H) box(shell, "Wall over entrance, assumed", lx0, lx1, DOOR_H, h, 0, ENTRY_W, guess(F.wall));
    hinged("Entrance door", flush() ? 0.62 : lx0, lx1, ENTRY_W, h);
    structure("Back wall, assumed", 0, mid, h, -0.5, 0, guess(F.wall));

    // Bathroom, at its clear size
    const inner = IN, outer = OUT;
    structure("Bathroom side wall", outer, inner, h, BDOOR_W, BATH_D, F.bath);
    structure("Bathroom front wall", outer, mid - COL / 2, h, BATH_D, BATH_D + TB, F.bath);
    if (h > DOOR_H) box(shell, "Wall over bathroom door", outer, inner, DOOR_H, h, 0, BDOOR_W, F.bath);
    hinged("Bathroom door", outer, inner, BDOOR_W, h);
    floor("Bathroom floor", inner, mid, 0, BATH_D, 0.04, MAT.tile);

    // Floor-to-ceiling glass
    pane("Side glass", 0, 0.2, Z2 + COL, FRONT - 0.42, h);
    solids.push([0, 0.2, Z2 + COL, FRONT]);
    const pw = pl / 4;
    for (let i = 0; i < 4; i++) {
      const track = i === 1 || i === 2 ? 0.21 : 0;
      const g = pane("Glass door panel", i * pw, (i + 1) * pw, FRONT - 0.2 - track, FRONT - 0.02 - track, h);
      if (track) { sliders.push([g, i === 1 ? -pw * 0.93 : pw * 0.93]); gates.push([i * pw, (i + 1) * pw, FRONT - 0.42, FRONT]); }
      else solids.push([i * pw, (i + 1) * pw, FRONT - 0.42, FRONT]);
    }

    solids.push([FIBRE_X, pl, BZ, FRONT - 0.44]);
    if (!state.furniture) return;
    if (state.mix.layout === "classic") furnishRoom(h); else furnishLayout(h);
    furnishBath(h);
  }

  /* A door leaf hinged at the back wall, swinging toward +x when opened */
  function hinged(name, x0, x1, width, h) {
    const top = Math.min(DOOR_H, h), g = new THREE.Group(), x = (x0 + x1) / 2;
    g.name = name;
    g.position.set(x, 0, 0.1);
    box(g, "leaf", -0.07, 0.07, 0.04, top - 0.06, 0, width - 0.18, MAT.door);
    for (const y of [0.7, 3.9]) if (y + 2.4 < top) box(g, "door panel", -0.1, 0.1, y, y + 2.4, 0.45, width - 0.63, MAT.doorPanel);
    if (top > 3.6) box(g, "handle", -0.22, 0.22, 3.3, 3.4, width - 0.5, width - 0.38, MAT.metal);
    shell.add(g);
    for (const z of [[0, 0.09], [width - 0.09, width]]) box(shell, name + " frame", x0 - 0.04, x1 + 0.04, 0, top, z[0], z[1], MAT.walnut);
    if (top === DOOR_H) box(shell, name + " frame", x0 - 0.04, x1 + 0.04, top - 0.09, top, 0, width, MAT.walnut);
    leaves.push(g);
    gates.push([x0, x1, 0, width]);
  }
  function soft(parent, name, x0, x1, y0, y1, z0, z1, material, radius) {
    const w = x1 - x0, t = y1 - y0, d = z1 - z0;
    const m = new THREE.Mesh(new RoundedBoxGeometry(w, t, d, 4, Math.min(radius || 0.12, w / 2.01, t / 2.01, d / 2.01)), material);
    m.name = name;
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  function cyl(parent, name, x, z, y0, y1, rTop, rBottom, material) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, y1 - y0, 28), material);
    m.name = name;
    m.position.set(x, (y0 + y1) / 2, z);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  function group(name) { const g = new THREE.Group(); g.name = name; shell.add(g); return g; }
  function curtain(x, z, width, h, turn) {
    const geo = new THREE.PlaneGeometry(width, h - 0.45, 60, 1), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin((p.getX(i) / width) * Math.PI * 12) * 0.13);
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, MAT.curtain);
    m.name = "Curtain";
    m.position.set(x, (h - 0.45) / 2 + 0.08, z);
    m.rotation.y = turn ? Math.PI / 2 : 0;
    m.castShadow = m.receiveShadow = true;
    shell.add(m);
  }

  /* Where the beds go, in reference coordinates: two while they fit with a way between, otherwise one */
  function bedZ(joined) {
    if (oneBed.has(fitKey())) return [6.5 + Math.min(1.4, Math.max(0.3, DEPTH - 5.6))];
    if (joined) return DEPTH >= 13.4 ? [8.1, 13.1] : DEPTH >= 10.9 ? [6.85, 11.85] : [6.5 + Math.min(1.6, Math.max(0.3, (DEPTH - 5.6) / 2))];
    if (DEPTH >= 14.1) return [7.9, 15.2];
    if (DEPTH >= 12) { const gap = Math.min(2.3, DEPTH - 10.8); return [6.85, 11.85 + gap]; }
    return [6.5 + Math.min(1.4, Math.max(0.3, DEPTH - 5.6))];
  }
  /* Bedside spots: before, between and after the beds */
  function besideZ() {
    const z = bedZ(), end = z[z.length - 1] + 5, out = [];
    if (z[0] - 6.5 > 1.3) out.push(z[0] - 0.73);
    if (z.length > 1 && z[1] - z[0] - 5 > 1.15) out.push((z[0] + 5 + z[1]) / 2);
    if (6.5 + DEPTH - 0.45 - end > 1.35) out.push(end + 0.75);
    return out;
  }
  // The platform reaches past the beds for trays, except where the room is too short for that
  function platformZ() { const z = bedZ(), more = DEPTH < 10.5 ? 0.3 : 1.1; return [Math.max(6.55, z[0] - more), Math.min(6 + DEPTH, z[z.length - 1] + 5 + more)]; }
  const trayZ = () => { const [a, b] = platformZ(); return besideZ().filter((z) => z - 0.33 > a && z + 0.33 < b); };
  /* A piece already drawn in its real place */
  function setPiece(name, solid) { const g = piece(name, solid); g.userData.set = true; return g; }

  /* Bedroom. In the plan view, anything mounted above the 4 foot cut is left out. */
  function furnishRoom(h) {
    const full = h > 5, X = innerX();

    // Two queen beds: 5 by 6.5 foot mattresses
    for (const z of bedZ()) {
      const g = piece("Queen bed", true), x1 = 16.95, x0 = x1 - 6.5, e = z + 5;
      soft(g, "headboard", x1, 17.2, 0.5, 3.5, z - 0.1, e + 0.1, MAT.chair, 0.1);
      box(g, "base", x0 + 0.05, x1, 0.35, 0.95, z + 0.05, e - 0.05, MAT.oak);
      for (const lx of [x0 + 0.2, x1 - 0.5]) for (const lz of [z + 0.2, e - 0.45]) box(g, "leg", lx, lx + 0.25, 0, 0.35, lz, lz + 0.25, MAT.walnut);
      soft(g, "mattress", x0, x1, 0.95, 1.75, z, e, MAT.linen, 0.16);
      soft(g, "duvet", x0 - 0.06, x0 + 4.5, 1.05, 1.92, z - 0.07, e + 0.07, MAT.linen, 0.18);
      soft(g, "folded edge", x0 + 3.75, x0 + 4.55, 1.2, 2, z - 0.08, e + 0.08, MAT.cloth, 0.14);
      soft(g, "throw", x0 + 0.45, x0 + 1.85, 1.1, 1.98, z - 0.1, e + 0.1, MAT.wool, 0.14);
      for (const k of [0.25, 2.6]) {
        soft(g, "pillow", x1 - 0.75, x1 - 0.12, 1.75, 3.05, z + k, z + k + 2.15, MAT.linen, 0.28).rotation.z = -0.28;
        soft(g, "pillow", x1 - 1.4, x1 - 0.8, 1.72, 2.75, z + k + 0.1, z + k + 2.05, MAT.linen, 0.26).rotation.z = -0.4;
      }
      soft(g, "cushion", x1 - 1.95, x1 - 1.5, 1.75, 2.6, z + 1.8, z + 3.2, MAT.cloth, 0.2).rotation.z = -0.45;
    }

    // Bedside tables with lamps
    for (const c of besideZ()) {
      const half = Math.abs(c - 14.05) < 0.01 ? 0.75 : 0.55, a = c - half, b = c + half, g = piece("Bedside table", true);
      box(g, "table", 15.8, 17.2, 0.45, 1.85, a, b, MAT.oak);
      box(g, "drawer line", 15.785, 15.8, 1.12, 1.16, a + 0.05, b - 0.05, MAT.walnut);
      for (const z of [a + 0.08, b - 0.2]) box(g, "leg", 15.95, 16.07, 0, 0.45, z, z + 0.12, MAT.walnut);
      cyl(g, "lamp base", 16.55, c, 1.85, 1.92, 0.24, 0.24, MAT.metal);
      cyl(g, "lamp stem", 16.55, c, 1.92, 2.6, 0.05, 0.05, MAT.metal);
      cyl(g, "lamp shade", 16.55, c, 2.55, 3.3, 0.3, 0.42, MAT.glow);
    }
    bedRug(8.4);

    // TV wall opposite the beds
    const tv = piece("TV unit", true);
    box(tv, "unit", X, 2.1, 0.5, 1.9, 7.4, 13.4, MAT.oak);
    for (const z of [9.4, 11.4]) box(tv, "door line", 2.1, 2.112, 0.55, 1.85, z, z + 0.04, MAT.walnut);
    for (const z of [7.6, 13]) box(tv, "leg", 0.9, 1.9, 0, 0.5, z, z + 0.15, MAT.walnut);
    cyl(tv, "kettle", 1.4, 8, 1.9, 2.55, 0.18, 0.27, MAT.metal);
    for (const z of [8.55, 8.95]) cyl(tv, "cup", 1.4, z, 1.9, 2.15, 0.14, 0.1, MAT.white);
    if (full) box(piece("Television"), "television", X + 0.01, X + 0.19, 3.4, 5.75, 8.3, 12.5, MAT.screen);

    // Writing desk
    const desk = piece("Desk", true);
    box(desk, "top", X, 2.4, 2.38, 2.5, 14, 17.6, MAT.oak);
    for (const z of [14.05, 17.43]) box(desk, "side", 0.75, 2.3, 0, 2.38, z, z + 0.12, MAT.walnut);
    const seat = piece("Desk chair", true);
    soft(seat, "chair seat", 2, 3.5, 1.4, 1.6, 15.1, 16.5, MAT.chair, 0.09);
    soft(seat, "chair back", 3.38, 3.55, 1.75, 2.9, 15.15, 16.45, MAT.chair, 0.08);
    for (const x of [2.1, 3.36]) for (const z of [15.2, 16.3]) box(seat, "chair leg", x, x + 0.1, 0, x > 3 ? 2.6 : 1.42, z, z + 0.1, MAT.walnut);
    box(desk, "notebook", 1.1, 1.7, 2.5, 2.56, 15.4, 16.2, MAT.cloth);

    // Sitting corner facing the glass
    for (const x of [1.3, 5.3]) {
      const g = piece("Armchair", true), e = x + 2.4;
      soft(g, "seat", x + 0.25, e - 0.25, 0.75, 1.4, 19.65, 21.75, MAT.chair, 0.18);
      soft(g, "back", x + 0.1, e - 0.1, 0.8, 2.8, 19.3, 19.8, MAT.chair, 0.2);
      for (const a of [x, e - 0.38]) soft(g, "arm", a, a + 0.38, 0.6, 1.95, 19.4, 21.65, MAT.chair, 0.16);
      soft(g, "cushion", x + 0.6, e - 0.6, 1.4, 2.3, 19.8, 20.15, MAT.wool, 0.16).rotation.x = -0.2;
      for (const lx of [x + 0.15, e - 0.3]) for (const lz of [19.5, 21.4]) box(g, "leg", lx, lx + 0.15, 0, 0.7, lz, lz + 0.15, MAT.walnut);
    }
    const tea = piece("Tea table", true);
    cyl(tea, "top", 4.5, 20.8, 1.55, 1.65, 0.68, 0.68, MAT.oak);
    cyl(tea, "stem", 4.5, 20.8, 0.08, 1.55, 0.08, 0.08, MAT.walnut);
    cyl(tea, "foot", 4.5, 20.8, 0.02, 0.08, 0.42, 0.42, MAT.walnut);
    cyl(tea, "teapot", 4.4, 20.65, 1.65, 1.98, 0.13, 0.2, MAT.white);
    cyl(tea, "cup", 4.75, 21, 1.65, 1.83, 0.12, 0.08, MAT.white);

    // Wardrobe on the bathroom wall, beside its door
    const wz = Math.min(6.45, BZ - 0.05), wx = OUT - 0.01;
    if (wz - 2.85 > 2.4) {
      const wr = setPiece("Wardrobe", true), wh = Math.min(7, h), c = (2.85 + wz) / 2;
      box(wr, "body", wx - 2, wx, 0.2, wh, 2.85, wz, MAT.oak);
      box(wr, "plinth", wx - 1.85, wx, 0, 0.2, 2.95, wz - 0.1, MAT.walnut);
      box(wr, "door line", wx - 2.015, wx - 2, 0.3, wh - 0.1, c - 0.02, c + 0.02, MAT.walnut);
      for (const z of [c - 0.23, c + 0.15]) if (full) box(wr, "handle", wx - 2.1, wx - 2, 3, 4.2, z, z + 0.08, MAT.metal);
    }

    // Luggage bench against the bathroom's front wall
    const lx = OUT + 0.49;
    if (BATH_W > 4) {
      const lug = setPiece("Luggage bench", true);
      box(lug, "bench", lx, lx + 2.8, 1.25, 1.4, BZ + 0.05, BZ + 1.1, MAT.oak);
      for (const x of [lx + 0.1, lx + 2.55]) box(lug, "leg", x, x + 0.15, 0, 1.25, BZ + 0.15, BZ + 1, MAT.walnut);
      soft(lug, "suitcase", lx + 0.3, lx + 2.2, 1.4, 2.15, BZ + 0.15, BZ + 1, MAT.cloth, 0.12);
    }

    potPlant(15.2, 22.4);   // glass corner
    const cz = FRONT - 0.71;
    curtain(1.2, cz, 1.7, h); curtain(HALF - 1.2, cz, 1.7, h); curtain(0.5, Z2 + COL + 0.82, 1.5, h, true);
    if (!full) return;
    box(shell, "Curtain rail", 0.3, FIBRE_X, h - 0.38, h - 0.28, cz - 0.05, cz + 0.05, MAT.metal);
    box(shell, "Curtain rail", 0.45, 0.55, h - 0.38, h - 0.28, Z2 + COL + 0.02, cz, MAT.metal);
    if (BATH_W > 5.8) {
      const m = setPiece("Full-length mirror"), x = OUT + 3.99;
      box(m, "frame", x, x + 1.7, 1.2, Math.min(7, h - 0.3), BZ, BZ + 0.08, MAT.oak);
      box(m, "glass", x + 0.1, x + 1.6, 1.3, Math.min(7, h - 0.3) - 0.1, BZ + 0.08, BZ + 0.1, MAT.mirror);
    }
    const h0 = 4.4, h1 = Math.min(7.4, OUT - 0.9);
    if (h1 - h0 > 1) {
      const hooks = group("Coat hooks");
      box(hooks, "rail", h0, h1, 5.4, 5.75, 0, 0.08, MAT.oak);
      for (let x = h0 + 0.3; x < h1 - 0.1; x += 0.55) box(hooks, "hook", x, x + 0.06, 5.42, 5.52, 0.08, 0.3, MAT.metal);
    }
  }

  function potPlant(px, pz) {
    const plant = piece("Plant", true);
    plant.userData.core = "pot";
    cyl(plant, "pot", px, pz, 0, 1.2, 0.55, 0.42, MAT.pot);
    for (let i = 0; i < 16; i++) {
      const pivot = new THREE.Group(), len = 1.5 + (i % 4) * 0.32;
      const lf = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), MAT.leaf);
      lf.name = "leaf"; lf.castShadow = true;
      lf.scale.set(0.2, len / 2, 0.04);
      lf.position.y = len / 2;
      pivot.position.set(px, 1.1, pz);
      pivot.rotation.set(0, i * 2.4, 0.18 + (i % 5) * 0.14);
      pivot.add(lf); plant.add(pivot);
    }
  }

  /* ---------- Wall behind the beds ---------- */

  /* From the bathroom wall to the glass, covering the middle pillar. Every type shares the same front face. */
  const REF_X = 17.2;   // the same face in the reference room
  function accentWall(h) {
    const z0 = BATH_D + TB, z1 = FRONT - 0.44, back = PL, type = state.mix.accent;
    const g = piece("Bed wall");
    if (type === "low") {
      const low = FRONT - 2.13;
      box(g, "panelling", FIBRE_X, back, 0, 3.9, BZ + 0.05, low, MAT.panel);
      box(g, "ledge", FIBRE_X - 0.08, back, 3.9, 3.98, BZ + 0.02, low + 0.03, MAT.oak);
      for (let z = BZ + 0.55; z < low - 0.1; z += 0.5) box(g, "groove", FIBRE_X - 0.015, FIBRE_X, 0.1, 3.8, z, z + 0.04, MAT.walnut);
      if (h > 5) for (const z of bedZ().map((q) => q + 2.5 + BZ - 6.5 + LEAD)) {
        const p = piece("Picture");
        box(p, "frame", back - 0.1, back, 4.7, 6.9, z - 1.55, z + 1.55, MAT.walnut);
        box(p, "print", back - 0.115, back - 0.1, 4.8, 6.8, z - 1.45, z + 1.45, MAT.art);
      }
      return;
    }
    const add = (geo, name) => { const m = new THREE.Mesh(geo, MAT.fibre); m.name = name; m.castShadow = m.receiveShadow = true; g.add(m); };
    if (type === "fluted") {
      const n = Math.round((z1 - z0) / 0.256), pitch = (z1 - z0) / n, shape = new THREE.Shape();
      shape.moveTo(back, z0);
      for (let i = 0; i < n; i++) {
        const z = z0 + i * pitch;
        shape.lineTo(FIBRE_X + 0.09, z);
        shape.lineTo(FIBRE_X + 0.09, z + pitch * 0.18);
        for (const [k, d] of [[0.24, 0.035], [0.4, 0.004], [0.59, 0], [0.78, 0.004], [0.94, 0.035]]) shape.lineTo(FIBRE_X + d, z + pitch * k);
      }
      shape.lineTo(FIBRE_X + 0.09, z1);
      shape.lineTo(back, z1);
      const geo = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false });
      geo.rotateX(Math.PI / 2);        // plan outline stands up into a wall
      geo.translate(0, h, 0);
      add(geo, "Grooved fibre");
    } else if (type === "wave") {
      const geo = new THREE.PlaneGeometry(z1 - z0, h, Math.round((z1 - z0) * 11.8), 48), p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) p.setZ(i, 0.075 * Math.sin(p.getX(i) * 4.6 + 1.15 * Math.sin((p.getY(i) + h / 2) * 0.75)));
      geo.computeVertexNormals();
      geo.rotateY(-Math.PI / 2);
      geo.translate(FIBRE_X + 0.08, h / 2, (z0 + z1) / 2);
      add(geo, "Wave fibre");
      box(g, "backing", FIBRE_X + 0.2, back, 0, h, z0, z1, MAT.fibre);
      box(g, "end trim", FIBRE_X, back, 0, h, z1, z1 + 0.05, MAT.metal);
    } else {
      const n = Math.max(2, Math.round((z1 - z0) / 2.8)), w = (z1 - z0) / n;
      box(g, "panels", FIBRE_X + 0.03, back, 0, h, z0, z1, MAT.fibre);
      for (let i = 0; i <= n; i++) { const z = Math.min(z0 + i * w, z1 - 0.05); box(g, "trim", FIBRE_X, FIBRE_X + 0.03, 0, h, z, z + 0.05, MAT.metal); }
      for (const y of h > 5 ? [h / 3, h * 2 / 3] : [3]) if (y < h) box(g, "trim", FIBRE_X + 0.005, FIBRE_X + 0.03, y, y + 0.05, z0, z1, MAT.metal);
    }
  }

  /* ---------- Lights ---------- */

  /* Where the lights go, following the furniture that found a place: [x, z] */
  function spots() {
    const layout = state.mix.layout, up = (re) => stood.filter((it) => it.now && it.zone !== "veranda" && re.test(it.name));
    const at = (it, x) => [x === undefined ? it.now[0] : x, it.now[1]];
    const beds = up(/^Queen/), side = layout === "platform"
      ? trayZ().flatMap((z) => { const p = up(/^Bed platform/)[0]; return p ? [[p.now[0] + 16.2 - 13.475, z + p.now[1] - p.box[4] / 2 - p.box[5] / 2]] : []; })
      : up(/^Bedside/).map((it) => at(it, layout === "classic" || it.now[0] < 9 ? undefined : it.now[0] + (it.name === "Bedside drawer" ? -0.35 : -0.3)));
    const sit = up({ lounge: /^Round table/, platform: /^Low tea/, window: /^Side table/, family: /^Bistro table/, stagger: /^Coffee table/ }[layout] || /^$/)[0], tv = up(/^TV and panel/)[0];
    return { side, strips: layout === "classic" ? [] : beds.map((it) => at(it, it.now[0] + (it.now[0] < 9 ? 1 : -1) * (it.now[2] / 2 - 0.2))),
      tv: tv ? tv.now[1] : null, sit: sit ? at(sit) : null };
  }
  const POSTS = [[HALF - 0.9, D - 1.03], [0.75, FRONT + 0.87]];
  const veranda = () => VD > 0 && state.mix.veranda !== "bare";
  /* Light plan: letter, name, bulb colour, quantity per room, tag positions [x, height, z] */
  function lightList() {
    const s = spots(), classic = state.mix.layout === "classic", X = innerX(), top = H - 0.2, big = BAY * DEPTH / 286;
    let down = (classic ? [[5, 11], [5, 18.5], [12.5, 11], [12.5, 18.5]] : [[4, 9], [8.6, 9], [4, 14], [8.6, 14], [5.4, 18.2], [9.6, 21.8]]).map(([x, z]) => [px(x), pz(z)]);
    if (big < 0.6 || big > 1.4) {   // much smaller or larger rooms: an even grid, about one light every 6 feet
      const nx = Math.max(1, Math.round((BAY - 3) / 5.5)), nz = Math.max(2, Math.round(DEPTH / 6));
      down = Array.from({ length: nx * nz }, (_, i) => [COL + (BAY - 1.5) * ((i % nx) + 0.5) / nx, BZ + DEPTH * (Math.floor(i / nx) + 0.5) / nz]);
    }
    const [bl, bh] = [bathPlan().basin, bathPlan().lights];
    return [
      ["A", "Ceiling downlights", "3000K", String(down.length), down.map(([x, z]) => [x, top, z])],
      state.mix.accent !== "low" && ["B", "LED strip washing the bed wall", "2700K", feet(DEPTH - 0.55) + " strip", [[FIBRE_X - 0.5, top, pz(11)], [FIBRE_X - 0.5, top, pz(18)]]],
      s.side.length && ["C", classic ? "Bedside table lamps" : "Bedside hanging lights", "2700K", String(s.side.length), s.side.map(([x, z]) => [x, classic ? 3.7 : 5, z])],
      s.strips.length && ["D", "LED strip under the beds", "2700K", s.strips.length + (s.strips.length > 1 ? " strips" : " strip"), s.strips.map(([x, z]) => [x, 0.5, z])],
      s.tv && ["E", "LED strip behind the TV panel", "2700K", "1 loop", [[X + 0.2, 6.5, s.tv]]],
      ["F", "Entrance downlights", "3000K", "2", [[(COL + OUT) / 2 - 0.6, top, BATH_D * 0.3], [(COL + OUT) / 2 - 0.6, top, BATH_D * 0.8]]],
      ["G", "Bathroom mirror light", "3000K", "1", [[bl[0], 6.9, bl[1]]]],
      ["H", "Bathroom downlights, damp-rated", "3000K", "2", bh.map(([x, z]) => [x, top, z])],
      s.sit && ["I", "Hanging light over the sitting area", "2700K", "1", [[s.sit[0], 6.4, s.sit[1]]]],
      veranda() && ["J", "Veranda string lights, outdoor", "2700K", `1 run, ${stringRuns().reduce((n, q) => n + q[2], 0)} bulbs`, [[HALF / 2, 7.6, D - 0.5], [1, 8, FRONT + VD / 2]]],
      ["K", "Wall light outside the entrance", "2700K", "1", [[-0.3, 6.2, 4.4]]],
      veranda() && ["L", "Veranda post lights, outdoor", "2700K", "2", POSTS.map(([x, z]) => [x, 2.4, z])],
    ].filter(Boolean);
  }
  /* String lights sag from the house to two poles at the front edge */
  function stringRuns() {
    const P1 = [0.35, 8, D - 0.35], P2 = [HALF - 0.1, 8, D - 0.35], n = Math.max(3, Math.round(VD * 0.75));
    return [[[0.6, H - 0.2, FRONT], P1, n], [P1, P2, Math.round(HALF * 0.667)], [[HALF - 0.6, H - 0.2, FRONT], P2, n]];
  }
  function lightFittings(h) {
    const g = group("Light fittings"), full = h > 5, top = full ? h : 4.06, list = lightList();
    const add = (m) => { m.castShadow = false; return m; };
    const ceil = group("Ceiling fittings");
    // With the ceiling lifted off, its fittings show only alongside the light plan
    ceil.visible = state.view === "inside" || state.points;
    for (const [key, , , , at] of list) if ("AFH".includes(key)) for (const [x, , z] of at) {
      add(cyl(ceil, "Downlight rim", x, z, top - 0.05, top, 0.27, 0.27, MAT.white));
      add(cyl(ceil, "Downlight", x, z, top - 0.07, top - 0.05, 0.2, 0.2, MAT.strip));
    }
    if (state.mix.accent !== "low") add(box(ceil, "Wall wash strip", FIBRE_X - 0.58, FIBRE_X - 0.42, top - 0.07, top - 0.01, BATH_D + TB + 0.05, FRONT - 0.5, MAT.strip));
    if (veranda()) for (const [x, z] of POSTS) {
      add(cyl(g, "Post light", x, z, 0.02, 2, 0.13, 0.13, MAT.walnut));
      add(cyl(g, "Post light lamp", x, z, 1.62, 1.86, 0.14, 0.14, MAT.strip));
      solids.push([x - 0.15, x + 0.15, z - 0.15, z + 0.15]);
    }
    if (!full) return;
    add(box(g, "Entrance wall light", -0.22, 0, 5.5, 6.1, 4.25, 4.55, MAT.walnut));
    for (const y of [5.46, 6.1]) add(box(g, "Entrance wall light lamp", -0.19, -0.03, y, y + 0.04, 4.28, 4.52, MAT.strip));
    if (!veranda()) return;
    const runs = stringRuns();
    for (const [x, , z] of [runs[0][1], runs[1][1]]) cyl(g, "Light pole", x, z, 0, 8.1, 0.06, 0.07, MAT.walnut);
    for (const [a, b, n] of runs) {
      const pt = (t) => new THREE.Vector3(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - 3.2 * t * (1 - t), a[2] + (b[2] - a[2]) * t);
      add(mesh(g, "Wire", new THREE.TubeGeometry(new THREE.CatmullRomCurve3([0, 0.25, 0.5, 0.75, 1].map(pt)), 20, 0.02, 4), MAT.frame));
      for (let i = 0; i < n; i++) { const m = add(mesh(g, "Bulb", new THREE.SphereGeometry(0.11, 10, 8), MAT.strip)); m.position.copy(pt((i + 0.5) / n)); m.position.y -= 0.12; }
    }
  }
  function mesh(parent, name, geo, material) {
    const m = new THREE.Mesh(geo, material);
    m.name = name;
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  function pendant(parent, x, z, h, low, r, tallShade, material) {
    if (h > 5) cyl(parent, "cord", x, z, low + tallShade, h, 0.015, 0.015, MAT.frame).castShadow = false;
    cyl(parent, "shade", x, z, low, low + tallShade, r * 0.72, r, material).castShadow = false;
    cyl(parent, "bulb", x, z, low - 0.02, low + 0.02, r * 0.8, r * 0.8, MAT.strip).castShadow = false;
  }

  /* ---------- Furniture ---------- */

  /* Pieces are drawn around their own origin facing the veranda, then placed and turned */
  const TURN = { front: 0, right: Math.PI / 2, back: Math.PI, left: -Math.PI / 2 };
  function place(g, x, z, facing) { g.position.set(x, 0, z); g.rotation.y = TURN[facing || "front"]; return g; }

  function bedding(g, x0, x1, z, y) {
    const e = z + 5;
    soft(g, "mattress", x0, x1, y, y + 0.8, z, e, MAT.linen, 0.16);
    soft(g, "duvet", x0 - 0.06, x0 + 4.7, y + 0.1, y + 0.97, z - 0.07, e + 0.07, MAT.linen, 0.18);
    soft(g, "bed runner", x0 + 0.3, x0 + 2.1, y + 0.13, y + 1.03, z - 0.1, e + 0.1, MAT.cloth, 0.14);
    for (const k of [0.25, 2.6]) {
      soft(g, "pillow", x1 - 0.8, x1 - 0.14, y + 0.8, y + 2, z + k, z + k + 2.15, MAT.linen, 0.28).rotation.z = -0.3;
      soft(g, "pillow", x1 - 1.4, x1 - 0.85, y + 0.78, y + 1.6, z + k + 0.15, z + k + 2, MAT.cloth, 0.24).rotation.z = -0.45;
    }
  }
  /* x is the headboard's front face, z the lower side of the mattress. "left" puts the head on the outer wall. */
  function bed(x, z, side, kind) {
    const g = piece("Queen bed", true), left = side === "left", a = -6.5, wall = 0.3;
    box(g, "strip under bed", a + 0.1, 0, 0.22, 0.3, 0.12, 4.88, MAT.strip).castShadow = false;
    box(g, "plinth", a + 0.6, 0, 0.02, 0.32, 0.6, 4.4, MAT.walnut);
    if (kind === "cane") {
      box(g, "frame", a - 0.05, 0, 0.32, 0.95, -0.05, 5.05, MAT.oak);
      box(g, "headboard frame", 0, wall, 0.32, 4, -0.1, 5.1, MAT.oak);
      for (const k of [0.1, 1.72, 3.34]) box(g, "cane panel", -0.02, 0, 1.3, 3.8, k, k + 1.5, MAT.cane);
    } else if (kind === "panel") {
      box(g, "frame", a - 0.05, 0, 0.32, 0.95, -0.05, 5.05, MAT.oak);
      soft(g, "headboard", 0, wall, 0.4, 4.4, 0, 5, MAT.chair, 0.12);
      for (const k of [1.23, 2.48, 3.73]) box(g, "headboard inlay", -0.015, 0.05, 0.6, 4.2, k, k + 0.04, MAT.metal);
      box(g, "foot trim", a - 0.07, a - 0.05, 0.36, 0.44, -0.05, 5.05, MAT.metal);
    } else {
      soft(g, "upholstered base", a - 0.05, 0, 0.32, 0.98, -0.05, 5.05, MAT.chair, 0.12);
      for (let i = 0; i < 4; i++) soft(g, "headboard channel", -0.02, wall, 0.4, 3.9, -0.1 + i * 1.3, 1.18 + i * 1.3, MAT.chair, 0.13);
    }
    bedding(g, a, 0, 0, 0.95);
    if (left) { g.position.set(x, 0, z + 5); g.rotation.y = Math.PI; } else g.position.set(x, 0, z);
  }
  function drumTable(x, z) {
    const g = piece("Bedside table", true);
    cyl(g, "drum", x, z, 0.02, 1.7, 0.52, 0.52, MAT.walnut);
    cyl(g, "top", x, z, 1.7, 1.78, 0.55, 0.55, MAT.white);
  }
  function hungDrawer(a, b) {
    const g = piece("Bedside drawer", true);
    box(g, "drawer", 15.9, REF_X, 1.2, 1.85, a, b, MAT.oak);
    box(g, "drawer line", 15.88, 15.9, 1.5, 1.54, a, b, MAT.walnut);
  }
  function sofa(x, z, len, facing, name) {
    const g = place(piece(name || "Sofa", true), x, z, facing), n = Math.max(1, Math.round((len - 0.8) / 1.7)), w = (len - 0.8) / n;
    soft(g, "base", 0, len, 0.35, 1.05, 0, 2.95, MAT.chair, 0.15);
    soft(g, "back", 0, len, 0.5, 2.7, 0, 0.7, MAT.chair, 0.22);
    for (const a of [0, len - 0.4]) soft(g, "arm", a, a + 0.4, 0.35, 2, 0.05, 2.9, MAT.chair, 0.16);
    for (let i = 0; i < n; i++) soft(g, "seat", 0.4 + i * w, 0.4 + (i + 1) * w, 1, 1.5, 0.65, 3, MAT.chair, 0.16);
    for (const k of [0.55, len - 1.65]) soft(g, "cushion", k, k + 1.1, 1.5, 2.6, 0.65, 1, MAT.cloth, 0.17).rotation.x = -0.22;
  }
  function armchair(x, z, facing, legs) {
    const g = place(piece("Armchair", true), x, z, facing);
    soft(g, "seat", -0.95, 0.95, 0.75, 1.4, -0.85, 1.2, MAT.chair, 0.18);
    soft(g, "back", -1.1, 1.1, 0.8, 2.8, -1.2, -0.7, MAT.chair, 0.2);
    for (const a of [-1.2, 0.82]) soft(g, "arm", a, a + 0.38, 0.6, 1.95, -1.1, 1.15, MAT.chair, 0.16);
    soft(g, "cushion", -0.6, 0.6, 1.4, 2.3, -0.7, -0.35, MAT.cloth, 0.16).rotation.x = -0.2;
    for (const a of [-1.05, 0.9]) for (const b of [-1, 0.9]) box(g, "leg", a, a + 0.15, 0, 0.7, b, b + 0.15, legs || MAT.walnut);
  }
  function chair(x, z, facing, name) {
    const g = place(piece(name || "Chair", true), x, z, facing);
    soft(g, "seat", -0.72, 0.72, 1.4, 1.6, -0.7, 0.7, MAT.cloth, 0.09);
    soft(g, "back", -0.7, 0.7, 1.85, 2.9, -0.72, -0.56, MAT.cloth, 0.08);
    for (const a of [-0.65, 0.55]) for (const b of [-0.68, 0.55]) box(g, "leg", a, a + 0.1, 0, b < 0 ? 2.6 : 1.42, b, b + 0.1, MAT.walnut);
  }
  function roundTable(name, x, z, r, height) {
    const g = piece(name, true);
    cyl(g, "top", x, z, height - 0.09, height, r, r, MAT.oak);
    cyl(g, "post", x, z, 0.08, height - 0.09, 0.09, 0.09, MAT.walnut);
    cyl(g, "foot", x, z, 0.02, 0.08, r * 0.6, r * 0.6, MAT.walnut);
    cyl(g, "teapot", x - 0.1, z - 0.15, height, height + 0.33, 0.13, 0.2, MAT.white);
    for (const k of [-0.32, 0.32]) cyl(g, "cup", x + k, z + 0.22, height, height + 0.18, 0.12, 0.08, MAT.white);
  }
  function pouffe(x, z) { soft(piece("Pouffe", true), "pouffe", x - 0.7, x + 0.7, 0.02, 1.3, z - 0.7, z + 0.7, MAT.cloth, 0.4); }
  function vase(g, x, z, y) {
    const pts = [[0, 0], [0.16, 0], [0.26, 0.3], [0.24, 0.6], [0.1, 0.95], [0.13, 1.15]].map(([a, b]) => new THREE.Vector2(a, b));
    mesh(g, "vase", new THREE.LatheGeometry(pts, 24), MAT.metal).position.set(x, y, z);
    for (let i = 0; i < 5; i++) { const m = mesh(g, "stem", new THREE.CylinderGeometry(0.012, 0.012, 1.5, 5), MAT.leaf); m.position.set(x + Math.cos(i * 1.3) * 0.16, y + 1.75, z + Math.sin(i * 1.3) * 0.16); m.rotation.set(Math.sin(i * 1.3) * 0.22, 0, -Math.cos(i * 1.3) * 0.22);
      const f = mesh(g, "bud", new THREE.SphereGeometry(0.1, 8, 6), MAT.wool); f.position.set(x + Math.cos(i * 1.3) * 0.33, y + 2.5, z + Math.sin(i * 1.3) * 0.33); }
  }
  function tvPanel(h, mid, wide) {
    if (h <= 5) return;
    const X = innerX(), a = mid - wide / 2, b = mid + wide / 2, t = Math.min(4.2, wide - 0.6) / 2, tv = piece("TV and panel");
    box(tv, "strip glow", X, X + 0.05, 2.72, 7.18, a - 0.08, b + 0.08, MAT.strip).castShadow = false;
    box(tv, "panel", X + 0.06, X + 0.16, 2.8, 7.1, a, b, MAT.fibre);
    box(tv, "television", X + 0.17, X + 0.3, 3.5, 5.85, mid - t, mid + t, MAT.screen);
  }
  function tvConsole(a, b) {
    const X = innerX(), g = piece("TV console", true);
    box(g, "console", X, X + 1.3, 1, 1.85, a, b, MAT.walnut);
    box(g, "console top", X, X + 1.35, 1.85, 1.92, a - 0.04, b + 0.04, MAT.oak);
    vase(g, X + 0.7, a + 0.5, 1.92);
    cyl(g, "bowl", X + 0.7, b - 0.7, 1.92, 2.1, 0.42, 0.2, MAT.metal);
  }
  function bedRug(x0) { const z = bedZ(); rug(x0, 15.4, z[0] + 0.8, z[z.length - 1] + (z.length > 1 ? 4.2 : 6.2)); }
  function rug(x0, x1, z0, z1) {
    const g = piece("Rug");
    box(g, "border", x0, x1, 0.02, 0.06, z0, z1, MAT.rugEdge);
    box(g, "rug", x0 + 0.2, x1 - 0.2, 0.06, 0.075, z0 + 0.2, z1 - 0.2, MAT.rug);
  }

  /* Every layout except the classic one: no cupboard, an open bench at the entrance */
  function furnishLayout(h) {
    const full = h > 5, X = innerX(), kind = state.mix.layout, HEAD = 16.9;

    const b1 = Math.min(6.4, BZ - 0.1), wx = OUT;
    if (b1 - 2.95 > 1.4) {
      const en = setPiece("Entrance bench", true);
      box(en, "bench", wx - 1.26, wx, 1.35, 1.5, 2.95, b1, MAT.walnut);
      for (const z of [3.1, b1 - 0.3]) box(en, "bracket", wx - 1.11, wx, 1.05, 1.35, z, z + 0.12, MAT.walnut);
      soft(en, "bench cushion", wx - 1.21, wx - 0.06, 1.5, 1.68, 3, b1 - 0.05, MAT.chair, 0.08);
      if (full) {
        const hk = group("Coat hooks");
        box(hk, "hook board", wx - 0.08, wx, 5.3, 5.7, 2.95, b1, MAT.walnut);
        for (let z = 3.25; z < b1 - 0.1; z += 0.55) box(hk, "hook", wx - 0.31, wx - 0.08, 5.4, 5.48, z, z + 0.07, MAT.metal);
      }
    }
    if (full) {
      const m = setPiece("Round mirror");
      for (const [r, z, t, material] of [[1.35, BZ + 0.05, 0.1, MAT.metal], [1.25, BZ + 0.11, 0.03, MAT.mirror2]]) {
        const c = cyl(m, "mirror", OUT + Math.min(4.29, (BATH_W + TB) / 2), z, 0, t, r, r, material);
        c.rotation.x = Math.PI / 2; c.position.y = 5;
      }
    }

    if (kind === "lounge") {
      for (const z of bedZ()) bed(HEAD, z);
      for (const z of besideZ()) drumTable(16.5, z);
      tvPanel(h, 10.4, 5.2); tvConsole(7.6, 13.2);
      sofa(0.75, 22.85, 3.9, "right");
      roundTable("Round table", 4.9, 20.9, 0.9, 1.3);
      pouffe(6.9, 20); pouffe(6.9, 22);
      const d = piece("Wall desk", true);
      box(d, "top", X, X + 1.7, 2.35, 2.5, 14.2, 17.7, MAT.oak);
      box(d, "drawer", X, X + 1.5, 2.05, 2.35, 14.3, 17.6, MAT.walnut);
      chair(X + 2, 15.95, "left", "Desk chair");
      bedRug(8);
    } else if (kind === "platform") {
      const g = piece("Bed platform", true), edge = BAY < 11.5 ? 10.4 : 9.75, zs = bedZ(), [p0, p1] = platformZ();
      box(g, "strip under platform", edge + 0.25, REF_X, 0.1, 0.2, p0 + 0.25, p1 - 0.25, MAT.strip).castShadow = false;
      box(g, "plinth", edge + 0.55, REF_X, 0.02, 0.3, p0 + 0.6, p1 - 0.6, MAT.walnut);
      box(g, "platform", edge, REF_X, 0.3, 0.75, p0, p1, MAT.oak);
      soft(g, "long back cushion", HEAD, REF_X, 0.75, 2.7, zs[0] - 0.3, zs[zs.length - 1] + 5.3, MAT.chair, 0.1);
      for (const z of trayZ()) box(g, "tray", 15.6, 16.8, 0.75, 1.0, z - 0.33, z + 0.33, MAT.walnut);
      for (const z of zs) bedding(piece("Queen mattress"), HEAD - 6.5, HEAD, z, 0.75);
      tvPanel(h, 10.4, 5.2);
      const b = piece("Low bench", true);
      box(b, "bench", X, X + 1.6, 0.75, 0.95, 7.4, 17.6, MAT.oak);
      for (const z of [7.6, 12.4, 17.2]) box(b, "support", X + 0.1, X + 1.4, 0, 0.75, z, z + 0.2, MAT.oak);
      soft(b, "bench cushion", X + 0.05, X + 1.55, 0.95, 1.2, 13.6, 17.4, MAT.cloth, 0.1);
      vase(b, X + 0.7, 8.1, 0.95);
      const mt = piece("Floor mat");
      box(mt, "border", 1.2, 7.3, 0.02, 0.12, 18.7, 23, MAT.rugEdge);
      box(mt, "mat", 1.35, 7.15, 0.12, 0.14, 18.85, 22.85, MAT.cane);
      const t = piece("Low tea table", true);
      soft(t, "top", 3, 5.6, 0.98, 1.12, 19.9, 21.9, MAT.walnut, 0.05);
      for (const x of [3.2, 5.25]) for (const z of [20.05, 21.6]) box(t, "leg", x, x + 0.15, 0.14, 0.98, z, z + 0.15, MAT.walnut);
      cyl(t, "teapot", 4.3, 20.8, 1.12, 1.45, 0.13, 0.2, MAT.white);
      for (const [x, z] of [[2.2, 20.9], [6.4, 20.9], [3.6, 19.3], [5, 19.3]]) soft(piece("Floor cushion", true), "cushion", x - 0.62, x + 0.62, 0.14, 0.5, z - 0.5, z + 0.5, MAT.cloth, 0.16);
    } else if (kind === "window") {
      for (const z of bedZ()) bed(HEAD, z, "", "cane");
      for (const z of besideZ()) { const half = Math.abs(z - 14.05) < 0.01 ? 0.75 : 0.55; hungDrawer(z - half, z + half); }
      tvPanel(h, 10.4, 5.2);
      const ws = piece("Window seat", true);
      box(ws, "seat box", 0.65, 3.5, 0.02, 1.2, 18.95, 22.9, MAT.oak);
      soft(ws, "seat cushion", 0.7, 3.5, 1.2, 1.6, 19, 22.85, MAT.cloth, 0.12);
      for (const [z, m] of [[19.1, MAT.chair], [20.4, MAT.wool], [21.6, MAT.chair]]) soft(ws, "cushion", 0.75, 1.2, 1.6, 2.8, z, z + 1.15, m, 0.18).rotation.z = 0.2;
      roundTable("Side table", 4.9, 20.9, 0.75, 1.7);
      armchair(7.1, 20.9, "left", MAT.cane);
      const c = piece("Long counter", true);
      box(c, "counter", X, X + 1.8, 2.35, 2.5, 7.4, 17.7, MAT.oak);
      for (const z of [7.4, 13.2, 17.55]) box(c, "support", X, X + 1.6, 0, 2.35, z, z + 0.15, MAT.oak);
      vase(c, X + 0.8, 7.9, 2.5);
      for (const z of [14.8, 16.6]) {
        const st = piece("Stool", true);
        cyl(st, "seat", X + 1.75, z, 1.4, 1.6, 0.6, 0.6, MAT.cloth);
        cyl(st, "post", X + 1.75, z, 0.02, 1.4, 0.08, 0.4, MAT.walnut);
      }
      bedRug(8);
    } else if (kind === "family") {
      // Both beds pushed together as one 10 foot family bed, freeing the glass side for sitting and meals
      const zs = bedZ(true), end = zs[zs.length - 1] + 5;
      for (const z of zs) bed(HEAD, z, "", "panel");
      for (const a of [zs[0] - 1.45, end + 0.25]) hungDrawer(a, a + 1.2);
      const fb = piece("Foot bench", true), fl = zs.length > 1 ? 3.1 : 2, fm = (zs[0] + end) / 2;
      soft(fb, "seat", 8.55, 9.85, 1.15, 1.55, (zs[0] + end) / 2 - fl, (zs[0] + end) / 2 + fl, MAT.cloth, 0.14);
      for (const x of [8.65, 9.6]) for (const z of [fm - fl + 0.3, fm + fl - 0.45]) box(fb, "leg", x, x + 0.14, 0, 1.18, z, z + 0.14, MAT.metal);
      rug(8, 15.4, zs[0] - 0.5, end + 0.5);
      tvPanel(h, 13.1, 5.6); tvConsole(9.6, 16.6);
      // Corner sofa turned to the view
      sofa(1.1, 18.95, 6, "front", "Corner sofa");
      const ch = piece("Sofa chaise", true);
      soft(ch, "base", 1.1, 3.4, 0.35, 1.05, 21.9, 22.95, MAT.chair, 0.12);
      soft(ch, "seat", 1.1, 3.4, 1, 1.5, 21.9, 23, MAT.chair, 0.14);
      roundTable("Coffee table", 5.1, 22.5, 0.6, 1.3);
      roundTable("Bistro table", 14.4, 21.6, 1.1, 2.45);
      chair(12.7, 21.6, "right", "Bistro chair"); chair(16.1, 21.6, "left", "Bistro chair");
      potPlant(X + 0.75, 8.3);
    } else {
      // One bed on the bed wall, one across the room, with a sofa in the space between
      const hb = X + 0.3;
      bed(HEAD, bedZ()[0], "", "panel"); bed(hb, 12.6, "left", "panel");
      for (const [x, z] of [[16.55, bedZ()[0] - 0.73], [16.55, bedZ()[0] + 5.75], [X + 0.62, 11.9], [X + 0.62, 18.3]]) drumTable(x, z);
      tvPanel(h, 9, 3.9); tvConsole(7, 10.9);
      sofa(REF_X, 15, 6, "left");
      const ct = piece("Coffee table", true);
      for (const [x, z, r, y] of [[12, 17.2, 1.05, 1.2], [12.5, 18.8, 0.72, 1.45]]) {
        cyl(ct, "top", x, z, y, y + 0.08, r, r, MAT.white);
        cyl(ct, "drum", x, z, 0.02, y, r * 0.8, r * 0.55, MAT.walnut);
      }
      vase(ct, 11.9, 17.1, 1.28);
      armchair(2.5, 21.2, "front"); armchair(6.4, 21.2, "front");
      roundTable("Tea table", 4.45, 21.4, 0.62, 1.6);
      rug(9.6, 14.6, 14.6, 20.6);
      const cb = piece("Sofa console", true);
      box(cb, "console", 15.9, REF_X, 0, 2.3, 21.3, 22.7, MAT.walnut);
      box(cb, "console top", 15.85, REF_X, 2.3, 2.38, 21.25, 22.75, MAT.oak);
      vase(cb, 16.5, 22, 2.38);
    }
    if (kind !== "family" && kind !== "stagger") potPlant(15.2, 22.4);
    const cz = FRONT - 0.71;
    curtain(1.2, cz, 1.7, h); curtain(FIBRE_X - 1, cz, 1.7, h);
    if (full) box(shell, "Curtain rail", 0.3, FIBRE_X, h - 0.38, h - 0.28, cz - 0.05, cz + 0.05, MAT.metal);
  }
  function hangingLights(h) {
    const kind = state.mix.layout, at = spots();
    if (kind === "classic") return;
    const hang = group("Bedside hanging lights"), shade = kind === "platform" ? MAT.linen : kind === "window" ? MAT.cane : kind === "stagger" ? MAT.metal : MAT.walnut;
    for (const [x, z] of at.side) pendant(hang, x, z, h, 3.35, 0.3, 0.75, shade);
    if (h > 5 && at.sit) pendant(group("Sitting area light"), ...at.sit, h, 4.9, 0.75, 0.6, shade);
  }

  /* ---------- Veranda. Drawn 18 by 12 feet, then fitted like the room ---------- */

  function shrubs(g, x0, x1, z0, z1, y, seed) {
    const rnd = seeded(seed), area = (x1 - x0) * (z1 - z0), n = Math.max(3, Math.round(area * 1.3));
    for (let i = 0; i < n; i++) {
      const r = 0.34 + rnd() * 0.3, m = mesh(g, "shrub", new THREE.IcosahedronGeometry(r, 1), i % 3 ? MAT.shrub : MAT.shrub2);
      const cl = (v, a, b) => Math.min(Math.max(v, a + r * 0.6), b - r * 0.6);
      m.position.set(cl(x0 + rnd() * (x1 - x0), x0, x1), y + r * 0.7, cl(z0 + rnd() * (z1 - z0), z0, z1));
      if (i % 2) { const f = mesh(g, "flower", new THREE.SphereGeometry(0.09, 8, 6), i % 4 === 1 ? MAT.wool : MAT.cloth); f.position.copy(m.position); f.position.y += r * 0.95; }
    }
  }
  function planter(x0, x1, z0, z1, seed, tall) {
    const g = piece("Planter", true), y = tall || 1.4;
    box(g, "box", x0, x1, 0.02, y, z0, z1, MAT.walnut);
    box(g, "soil", x0 + 0.08, x1 - 0.08, y, y + 0.02, z0 + 0.08, z1 - 0.08, MAT.soil);
    shrubs(g, x0, x1, z0, z1, y, seed);
  }
  function railing(kind) {
    const g = setPiece("Veranda railing"), H1 = 3.5, z = D - 0.14, runs = [[0, E / (PAIR ? 2 : 1), z - 0.04, z + 0.04], [0.06, 0.14, FRONT, D - 0.1], ...(PAIR ? [] : [[E - 0.14, E - 0.06, FRONT, D - 0.1]])];
    for (const [x0, x1, z0, z1] of runs) {
      const along = x1 - x0 > 1, len = along ? x1 - x0 : z1 - z0, n = Math.round(len / 4);
      const m = kind === "timber" ? MAT.oak : MAT.frame;
      box(g, "top rail", x0, x1, H1 - 0.12, H1, z0 - (along ? 0.05 : 0), z1 + (along ? 0.05 : 0), m);
      for (let i = 0; i <= n; i++) {
        const p = Math.min((i * len) / n, len - 0.14);
        if (along) box(g, "post", x0 + p, x0 + p + 0.14, 0, H1, z0 - 0.03, z1 + 0.03, m); else box(g, "post", x0 - 0.03, x1 + 0.03, 0, H1, z0 + p, z0 + p + 0.14, m);
      }
      if (kind === "glass") box(g, "glass", x0, x1, 0.25, H1 - 0.15, z0 + (along ? 0.02 : 0), z1 - (along ? 0.02 : 0), MAT.glass);
      else for (let y = 0.45; y < H1 - 0.2; y += kind === "timber" ? 0.55 : 0.42) box(g, "bar", x0, x1, y, y + (kind === "timber" ? 0.24 : 0.05), z0 + 0.01, z1 - 0.01, m);
    }
  }
  function buildVeranda(h) {
    const v = pick("veranda"), kind = state.mix.veranda, F = FRONT;
    floor("Veranda floor", 0, PAIR ? HALF : E, F, D, 0.02, MAT[v.floor]);
    if (v.rail) railing(v.rail);
    if (!state.furniture) return;
    if (kind === "tea") {
      const t = piece("Garden table", true);
      cyl(t, "top", 9, 30.6, 2.35, 2.47, 1.65, 1.65, MAT.oak);
      cyl(t, "post", 9, 30.6, 0.1, 2.35, 0.14, 0.2, MAT.walnut);
      cyl(t, "foot", 9, 30.6, 0.02, 0.1, 0.95, 0.95, MAT.walnut);
      cyl(t, "teapot", 8.9, 30.5, 2.47, 2.9, 0.17, 0.26, MAT.white);
      for (let i = 0; i < 4; i++) cyl(t, "cup", 9 + Math.cos(i * 1.57) * 1.05, 30.6 + Math.sin(i * 1.57) * 1.05, 2.47, 2.65, 0.13, 0.09, MAT.white);
      chair(9, 28.3, "front", "Garden chair"); chair(9, 32.9, "back", "Garden chair"); chair(6.7, 30.6, "right", "Garden chair"); chair(11.3, 30.6, "left", "Garden chair");
      planter(0.3, 1.7, 26, 34, 3); planter(2.6, 6, 34.1, 35.4, 7); planter(12, 15.6, 34.1, 35.4, 9);
      const b = piece("Garden bench", true);
      box(b, "seat", 15.9, 17.6, 1.35, 1.5, 26, 31.5, MAT.oak);
      for (const z of [26.2, 31.1]) box(b, "leg", 16, 17.5, 0, 1.35, z, z + 0.2, MAT.walnut);
      soft(b, "cushion", 15.95, 17.55, 1.5, 1.75, 26.05, 31.45, MAT.cloth, 0.1);
    } else if (kind === "lounge") {
      sofa(0.7, 33.4, 7, "right", "Outdoor sofa");
      sofa(10.8, 35.4, 6.6, "back", "Outdoor sofa");
      const t = piece("Outdoor coffee table", true);
      soft(t, "top", 5.2, 8.6, 1.15, 1.3, 28.6, 30.8, MAT.oak, 0.06);
      box(t, "base", 5.7, 8.1, 0.02, 1.15, 29, 30.4, MAT.walnut);
      vase(t, 6.9, 29.7, 1.3);
      armchair(12.6, 29.6, "left"); pouffe(12.2, 32);
      const r = piece("Outdoor rug");
      box(r, "border", 4, 13.6, 0.02, 0.05, 27.2, 32.4, MAT.rugEdge); box(r, "rug", 4.25, 13.35, 0.05, 0.06, 27.45, 32.15, MAT.rug);
      planter(16.3, 17.7, 25, 33, 5); planter(0.4, 3.6, 34, 35.4, 8);
    } else if (kind === "fire") {
      const pad = piece("Gravel circle");
      cyl(pad, "gravel", 9, 30.3, 0.02, 0.05, 4.6, 4.6, MAT.gravel);
      const f = piece("Fire bowl", true);
      cyl(f, "fire bowl", 9, 30.3, 0.35, 1.25, 1.45, 0.75, MAT.frame); cyl(f, "foot", 9, 30.3, 0.03, 0.35, 0.6, 0.8, MAT.frame);
      cyl(f, "embers", 9, 30.3, 1.25, 1.28, 1.3, 1.3, MAT.soil);
      for (let i = 0; i < 7; i++) { const c = mesh(f, "flame", new THREE.LatheGeometry([[0, 0], [0.17, 0.12], [0.2, 0.3], [0.12, 0.62], [0.05, 0.9], [0, 1.1]].map(([q, y]) => new THREE.Vector2(q, (y - 0.42) * (1 + (i % 3) * 0.3))), 16), MAT.flame); c.position.set(9 + Math.cos(i * 2.4) * 0.13 * i, 1.7 + (i % 4) * 0.12, 30.3 + Math.sin(i * 2.4) * 0.13 * i); c.castShadow = false; }
      armchair(5.6, 30.3, "right"); armchair(12.4, 30.3, "left"); armchair(7.2, 33.8, "back"); armchair(10.8, 33.8, "back");
      planter(0.3, 1.7, 26, 35, 4); planter(16.2, 17.7, 25, 33.4, 6);
      const w = piece("Log store", true);
      box(w, "frame", 13.4, 15.8, 0, 0.12, 34.2, 35.4, MAT.frame); box(w, "frame", 13.4, 13.5, 0, 2.6, 34.2, 35.4, MAT.frame); box(w, "frame", 15.7, 15.8, 0, 2.6, 34.2, 35.4, MAT.frame);
      for (let y = 0; y < 5; y++) for (let x = 0; x < 5 - (y % 2); x++) { const l = cyl(w, "log", 13.76 + x * 0.43 + (y % 2) * 0.21, 34.8, 0, 1.1, 0.2, 0.2, MAT.oak); l.rotation.x = Math.PI / 2; l.position.y = 0.34 + y * 0.4; }
    } else if (kind === "garden") {
      const lawn = piece("Lawn");
      box(lawn, "grass", 9.6, 17.8, 0.02, 0.12, 27.6, 33.6, MAT.grass);
      for (let i = 0; i < 4; i++) { const p = piece("Stepping stone"); cyl(p, "stone", 10.8 + i * 1.75, 28.6 + i * 1.1, 0.1, 0.17, 0.72, 0.72, MAT.gravel); }
      planter(0.3, 1.8, 25.8, 35.4, 13, 1.7); planter(1.9, 16.2, 34.1, 35.4, 21, 1.7);
      const b = piece("Built-in bench", true);
      box(b, "seat", 1.85, 3.5, 0.02, 1.4, 27, 33.9, MAT.oak); soft(b, "cushion", 1.9, 3.5, 1.4, 1.65, 27.1, 33.8, MAT.cloth, 0.1);
      roundTable("Bistro table", 5.2, 30.4, 1, 2.3); chair(7.2, 30.4, "left", "Garden chair");
      const t = piece("Small tree", true);
      t.userData.core = "trunk";
      cyl(t, "trunk", 16.5, 28.9, 0.1, 4.2, 0.1, 0.16, MAT.walnut);
      if (h > 5) for (const [x, y, z, r] of [[0, 5, 0, 1.15], [0.7, 4.5, 0.4, 0.8], [-0.7, 4.6, -0.3, 0.85], [0.1, 5.8, -0.2, 0.75]]) mesh(t, "leaves", new THREE.IcosahedronGeometry(r, 1), r > 0.8 ? MAT.shrub : MAT.shrub2).position.set(16.5 + x, y, 28.9 + z);
    } else if (kind === "swing") {
      const s = piece("Swing seat", true);
      for (const x of [2.2, 8.2]) for (const k of [-1, 1]) { const leg = box(s, "frame leg", x - 0.08, x + 0.08, 0, 7, 31, 31.16, MAT.walnut); leg.scale.y = Math.min(h, 7) / 7; leg.position.y = Math.min(h, 7) / 2; leg.position.z = 31 + k * (h > 5 ? 0.95 : 1.4); leg.rotation.x = k * -0.27; }
      if (h > 5) { box(s, "beam", 2, 8.4, 6.75, 6.95, 30.9, 31.1, MAT.walnut); for (const x of [3, 7.4]) for (const z of [30.3, 31.9]) box(s, "rope", x, x + 0.04, 1.6, 6.8, z, z + 0.04, MAT.cane); }
      box(s, "seat", 2.8, 7.6, 1.35, 1.5, 30, 32.1, MAT.oak); soft(s, "seat cushion", 2.85, 7.55, 1.5, 1.8, 30.3, 32.1, MAT.chair, 0.12);
      soft(s, "seat back", 2.85, 7.55, 1.6, 3, 30, 30.35, MAT.chair, 0.14);
      for (const x of [3.1, 6.2]) soft(s, "cushion", x, x + 1.1, 1.8, 2.8, 30.35, 30.7, MAT.cloth, 0.16);
      for (const x of [11, 14]) {
        const l = piece("Lounger", true);
        box(l, "frame", x, x + 2.2, 0.75, 0.95, 28.6, 34.6, MAT.oak);
        for (const a of [x + 0.05, x + 2]) for (const z of [28.8, 34.2]) box(l, "leg", a, a + 0.15, 0, 0.75, z, z + 0.15, MAT.walnut);
        soft(l, "mattress", x + 0.05, x + 2.15, 0.95, 1.3, 30.4, 34.6, MAT.chair, 0.12);
        const b = soft(l, "backrest", x + 0.05, x + 2.15, 0.95, 1.3, 28.3, 30.6, MAT.chair, 0.12); b.rotation.x = 0.7; b.position.set(x + 1.1, 1.8, 29.6);
        soft(l, "head cushion", x + 0.4, x + 1.8, 2.3, 2.6, 28.6, 29.3, MAT.cloth, 0.13).rotation.x = 0.7;
      }
      planter(0.3, 1.6, 25.8, 29.4, 15); planter(16.8, 17.8, 25, 33.6, 17); planter(3, 8, 34.3, 35.4, 19);
    }
  }

  /* Bathroom. The fittings stand in a row along one wall: basin nearest the door, then the toilet, then the shower.
     u runs along that wall and v out from it. A wide bathroom uses the front wall, a narrow deep one the wall facing the door. */
  function bathPlan() {
    const deep = BATH_W < 6.6 && BATH_D >= 6.6 || BATH_W < 5, L = deep ? BATH_D : BATH_W, A = deep ? BATH_W : BATH_D, wet = L < 6.6;
    const sw = wet ? 0 : L >= 9 ? Math.min(3.01 + (L - 9.01) * 0.4, 4.5) : L >= 8.5 ? L - 5.99 : 2.6;
    const vw = wet ? 1.5 : Math.min(2.5 + Math.max(0, L - 9) * 0.3, L - sw - 2.95, 5), v0 = wet ? 0.15 : L >= 8.5 ? 0.39 : 0.2;
    const free = L - sw, tc = wet ? v0 + vw + 0.95 : L >= 8.5 && L < 9.1 ? 4.39 : (v0 + vw + free) / 2;
    const at = (u, v) => (deep ? [PL - v, u] : [IN + u, BATH_D - v]);
    const mid = wet ? L - 1.1 : L - sw / 2;
    return { deep, L, A, wet, sw, vw, v0, tc, at, basin: at(v0 + vw / 2, 0.4), lights: [at(L * 0.42, A * 0.6), at(mid, A * 0.6)] };
  }
  function furnishBath(h) {
    const full = h > 5, { deep, L, A, wet, sw, vw, v0, tc, at } = bathPlan();
    // Drawn with u along x and the wall at z = 0, then turned to the wall in use
    const stand = (g) => { if (deep) { g.scale.x = -1; g.rotation.y = Math.PI / 2; g.position.set(PL, 0, 0); } else g.position.set(IN, 0, BATH_D); return g; };
    const v = stand(setPiece("Basin unit", true)), c = v0 + vw / 2;
    box(v, "vanity", v0, v0 + vw, 0.9, 2.6, -1.7, 0, MAT.oak);
    box(v, "counter", v0 - 0.05, v0 + vw + 0.05, 2.6, 2.72, -1.75, 0, MAT.white);
    const br = Math.min(0.62, vw / 2 - 0.1);
    cyl(v, "bowl", c, -0.9, 2.72, 3.1, br, br * 0.72, MAT.white);
    cyl(v, "bowl inside", c, -0.9, 3.1, 3.105, br - 0.09, br - 0.09, MAT.tile);
    box(v, "tap", c - 0.05, c + 0.05, 2.72, 3.55, -0.22, -0.12, MAT.metal);
    box(v, "tap spout", c - 0.05, c + 0.05, 3.47, 3.55, -0.7, -0.12, MAT.metal);

    const t = stand(setPiece("Toilet", true));
    soft(t, "cistern", tc - 0.65, tc + 0.65, 1.3, 2.75, -0.65, -0.02, MAT.white, 0.1);
    cyl(t, "pan", tc, -1.4, 0.02, 1.3, 0.62, 0.42, MAT.white).scale.z = 1.3;
    cyl(t, "seat", tc, -1.4, 1.3, 1.42, 0.65, 0.65, MAT.white).scale.z = 1.3;

    const sh = stand(setPiece("Shower")), x0 = L - (wet ? 2.2 : sw), top = Math.min(6.6, h), sv = A - 2.45;
    box(sh, "tray", x0, L, 0.04, wet ? 0.05 : 0.12, wet ? -Math.min(A, 2.6 + 0.2) : -A, 0, wet ? MAT.tile : MAT.white);
    if (!wet && sv > 1.4) {
      box(sh, "glass screen", x0, x0 + 0.06, 0.12, top, -sv, 0, MAT.glass);
      box(sh, "screen edge", x0 - 0.02, x0 + 0.08, 0.12, top, -sv - 0.05, -sv + 0.02, MAT.frame);
      const a = at(x0 - 0.05, 0), b = at(x0 + 0.1, sv + 0.05);
      solids.push([Math.min(a[0], b[0]), Math.max(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[1], b[1])]);
    }
    if (!full) return;
    const m = -A / 2;
    box(sh, "riser", L - 0.11, L - 0.03, 3.2, 7.1, m - 0.04, m + 0.04, MAT.metal);
    box(sh, "arm", L - 1.21, L - 0.03, 7.05, 7.12, m - 0.04, m + 0.04, MAT.metal);
    cyl(sh, "rain head", L - 1.21, m, 6.95, 7.05, 0.42, 0.42, MAT.metal);
    box(sh, "mixer", L - 0.21, L - 0.01, 3.4, 3.65, m - 0.4, m + 0.4, MAT.metal);
    box(v, "mirror", v0 + 0.2, v0 + vw - 0.2, 3.9, 6.6, -0.05, -0.01, MAT.mirror);
    box(v, "mirror light", v0 + 0.5, v0 + vw - 0.5, 6.7, 6.82, -0.2, -0.01, MAT.strip);
    const g = cyl(stand(group("Water heater")), "Water heater", tc, -0.65, Math.min(6.3, h - 2), Math.min(8, h - 0.3), 0.6, 0.6, MAT.white);
    g.castShadow = false;
    if (L < 5.4) return;
    const r = stand(group("Towel rail"));
    box(r, "rail", 3.19, 5.19, 4.2, 4.26, 0.22 - A, 0.28 - A, MAT.metal);
    soft(r, "towel", 3.49, 4.79, 2.4, 4.3, 0.14 - A, 0.36 - A, MAT.linen, 0.08);
  }

  /* 5'7" person */
  function addPerson() {
    const g = new THREE.Group();
    g.name = "Person for scale";
    const [px, pz] = clearSpot(COL + 6.6 * BAY / 16.5, BZ + 6.5 * DEPTH / 17.333);
    const limb = (rad, len, dx, y, tilt) => {
      const m = new THREE.Mesh(new THREE.CapsuleGeometry(rad, len, 6, 16), MAT.person);
      m.position.set(px + dx, y, pz);
      m.rotation.z = tilt || 0;
      m.name = "Person"; m.castShadow = true;
      g.add(m);
      return m;
    };
    for (const k of [-1, 1]) {
      limb(0.2, 2.2, k * 0.24, 1.3, 0);
      limb(0.13, 1.8, k * 0.76, 3.4, k * 0.1);
    }
    limb(0.36, 1.2, 0, 3.6, 0).scale.set(1.45, 1, 0.85);
    limb(0.15, 0.2, 0, 4.65, 0);
    limb(0.31, 0.16, 0, 5.2, 0);
    solids.push([px - 0.8, px + 0.8, pz - 0.4, pz + 0.4]);
    shell.add(g);
  }
  function applySlide() {
    for (const [g, dx] of sliders) g.position.x = dx * slide;
    for (const g of leaves) g.rotation.y = slide * Math.PI / 2;
  }

  /* Measurements: lines in the scene, text in HTML */
  const midZ = Z2 + COL / 2;
  const DIMS = [
    [E, [0, D + 1.6], [E, D + 1.6]],
    [D, [E + 1.6, 0], [E + 1.6, D]],
    [BAY, [COL, midZ], [COL + BAY, midZ]],
    PAIR && [BAY, [HALF + COL / 2, midZ], [W - COL, midZ]],
    [DEPTH, [FIBRE_X - 1.6, BZ], [FIBRE_X - 1.6, FRONT]],
    VD > 0 && [VD, [1, FRONT], [1, D]],
    [BATH_W, [IN, BATH_D / 2], [PL, BATH_D / 2], `${feet(BATH_W)} × ${feet(BATH_D)}`],
    [Z2 - Z1 - COL, [1.5, Z1 + COL], [1.5, Z2]],
    [SIDE, [1.5, Z2 + COL], [1.5, FRONT]],
    PAIR && [Z1, [HALF + 1, 0], [HALF + 1, Z1]],
  ].filter(Boolean).map(([n, a, b, t]) => [t || feet(n), a, b]);
  const NAMES = [["Bedroom", px(6), pz(13.5)], ["Bathroom", (IN + PL) / 2, 1.2], VD > 3 && ["Veranda", HALF / 2, FRONT + VD / 2]].filter(Boolean)
    .flatMap(([t, x, z]) => (PAIR ? [[t, x, z], [t, W - x, z]] : [[t, x, z]]));
  const lines = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: "#1c1d1b", depthTest: false, transparent: true }));
  lines.renderOrder = 10;
  const pts = [];
  for (const [, a, b] of DIMS) {
    const t = a[1] === b[1] ? [0, 0.35] : [0.35, 0], y = 0.08;
    pts.push(a[0], y, a[1], b[0], y, b[1]);
    for (const p of [a, b]) pts.push(p[0] - t[0], y, p[1] - t[1], p[0] + t[0], y, p[1] + t[1]);
  }
  lines.geometry.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
  lines.scale.setScalar(M);
  scene.add(lines);
  const tags = [
    ...DIMS.map(([t, a, b]) => ({ t, x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2 })),
    ...NAMES.map(([t, x, z]) => ({ t, x, z, name: true })),
  ].map((d) => {
    const el = document.createElement("span");
    el.textContent = d.t;
    if (d.name) el.className = "name";
    $("labels").append(el);
    return { ...d, el };
  });
  const v = new THREE.Vector3();
  let bulbs = [], sizes = [];
  const outlines = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: "#1c1d1b" }));
  outlines.scale.setScalar(M);
  outlines.frustumCulled = false;
  scene.add(outlines);
  const bySize = (p) => {
    const a = p.max.x - p.min.x, b = p.max.z - p.min.z;
    const flat = `${feet(Math.max(a, b))} × ${feet(Math.min(a, b))}`;
    if (state.view === "plan") return flat;   // walls and tall pieces are cut here, so heights would be wrong
    // Floor pieces and low wall-hung ones are measured up from the floor; pictures and mirrors by their own height
    return `${flat} × ${feet(p.min.y < 2 ? p.max.y : p.max.y - p.min.y)} high`;
  };
  const rank = (p) => (/railing|wall|rug|mat|circle|Lawn/i.test(p.name) ? 2 : /bed|sofa|platform/i.test(p.name) ? 0 : 1);
  function row(first, title, detail) {
    const li = document.createElement("li"), b = document.createElement("b"), t = document.createElement("span"), q = document.createElement("span");
    b.textContent = first; t.textContent = title; q.textContent = detail;
    t.append(q); li.append(b, t);
    return li;
  }
  /* Tags and lists for the furniture and lights now in the room */
  function listPieces() {
    for (const d of [...bulbs, ...sizes]) d.el.remove();
    const tag = (cls, text, more) => {
      const el = document.createElement("span");
      el.className = cls; el.textContent = text;
      if (more) { const i = document.createElement("i"); i.textContent = more; el.append(i); }
      $("labels").append(el);
      return el;
    };
    const LIGHTS = lightList();
    bulbs = LIGHTS.flatMap(([letter, , , , at]) => at.map(([x, y, z]) => ({ x, y, z, el: tag("bulb", letter), kind: "bulb" })));
    $("legend").replaceChildren(...LIGHTS.map(([l, name, warmth, count]) => row(l, name, `${count}, ${warmth}`)));
    sizes = [...pieces].sort((a, b) => rank(a) - rank(b)).map((p) => ({
      x: (p.min.x + p.max.x) / 2, y: p.max.y + 0.15, z: (p.min.z + p.max.z) / 2, kind: "size", el: tag("size", p.name, bySize(p)) }));
    // The plan view trims tall pieces, so the list is refreshed only from full-height builds
    if (state.view !== "plan") {
      const lots = new Map();
      for (const p of pieces) { const k = p.name + "|" + bySize(p); lots.set(k, (lots.get(k) || 0) + 1); }
      $("sizeList").replaceChildren(...[...lots].map(([k, n]) => row(n, ...k.split("|"))));
    }
    const out = state.furniture ? Object.entries(leftOut()) : [];
    $("outBox").hidden = !out.length;
    $("outList").replaceChildren(...out.map(([n, k]) => { const li = document.createElement("li"); li.textContent = k > 1 ? `${n} (${k})` : n; return li; }));
    const e = [];
    for (const { min: a, max: b } of pieces) for (const f of PAIR ? [false, true] : [false]) {
      const x = f ? [W - a.x, W - b.x] : [a.x, b.x], y = [Math.max(a.y, 0.03), b.y], z = [a.z, b.z];
      for (const i of [0, 1]) for (const j of [0, 1]) e.push(x[0], y[i], z[j], x[1], y[i], z[j], x[i], y[0], z[j], x[i], y[1], z[j], x[i], y[j], z[0], x[i], y[j], z[1]);
    }
    outlines.geometry.dispose();
    outlines.geometry = new THREE.BufferGeometry();
    outlines.geometry.setAttribute("position", new THREE.Float32BufferAttribute(e, 3));
  }
  const showDims = () => state.dims && state.view !== "inside";
  function drawLabels() { lines.visible = showDims(); outlines.visible = state.sizes; }
  /* Does a full-height wall stand between the viewer and a light? */
  function walled(x, z) {
    const cx = camera.position.x / M, cz = camera.position.z / M, dx = x - cx, dz = z - cz;
    return tall.some(([x0, x1, z0, z1]) => {
      let a = 0, b = 0.98;
      for (const [p, d, lo, hi] of [[cx, dx, x0, x1], [cz, dz, z0, z1]]) {
        if (Math.abs(d) < 1e-6) { if (p < lo || p > hi) return false; continue; }
        const t0 = (lo - p) / d, t1 = (hi - p) / d;
        a = Math.max(a, Math.min(t0, t1)); b = Math.min(b, Math.max(t0, t1));
      }
      return a < b;
    });
  }
  const NUDGES = [[0, 0], [0, -0.6], [0, 0.6], [-1, 0], [1, 0], [0, -1.1], [0, 1.1], [-1, -0.7], [1, -0.7], [-1, 0.7], [1, 0.7]];
  function placeLabels() {
    const taken = [], inside = state.view === "inside", flip = inside && camera.position.x / M > W / 2;
    if (inside) {
      const label = flip ? "Go to left room" : "Go to right room";
      if ($("other").textContent !== label) $("other").textContent = label;
    }
    const high = state.view === "plan" ? 4 : H;
    for (const d of [...tags, ...bulbs, ...sizes]) {
      const x0 = d.kind && flip ? W - d.x : d.x;
      let hide = d.kind ? !(d.kind === "bulb" ? state.points : state.sizes) || (inside && walled(x0, d.z)) : !showDims();
      if (!hide) {
        v.set(x0 * M, d.kind ? Math.min(d.y, high) * M : 0.03, d.z * M).project(camera);
        d.w = d.w || d.el.offsetWidth; d.h = d.h || d.el.offsetHeight;
        const cx = (v.x + 1) / 2 * innerWidth - d.w / 2, cy = (1 - v.y) / 2 * innerHeight - d.h / 2;
        // A label that would cover another one shifts a little, or steps aside until there is room
        hide = true;
        if (v.z <= 1) for (const [i, j] of d.kind === "size" ? NUDGES : [[0, 0]]) {
          const x = cx + i * d.w * 0.55, y = cy + j * (d.h + 3);
          if (taken.some((q) => x < q[2] + 2 && x + d.w + 2 > q[0] && y < q[3] + 2 && y + d.h + 2 > q[1])) continue;
          d.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
          taken.push([x, y, x + d.w, y + d.h]);
          hide = false;
          break;
        }
      }
      d.el.style.visibility = hide ? "hidden" : "visible";
    }
  }
  /* Daylight or evening, and the finishes that follow the style */
  function mood() {
    const night = state.evening, inside = state.view === "inside";
    sky.intensity = night ? (inside ? 1.15 : 1) : inside ? 2.7 : 1.9;   // indoors, stands in for light bouncing under the ceiling
    sky.color.set(night ? "#e6e4e2" : "#ffffff");
    sky.groundColor.set(night ? "#a89a8a" : "#cfc6b6");
    sun.intensity = night ? 0.25 : 2.3;
    sun.color.set(night ? "#a9bde0" : "#fff3df");
    scene.background.set(night ? "#26313b" : "#eef0ee");
    rig.visible = night;
    ground.visible = !night;
    MAT.glow.emissiveIntensity = night ? 1.4 : 0.9;
    MAT.strip.emissiveIntensity = night ? 1.5 : 0.6;
    for (const k of ["metal", "walnut", "oak", "fibre", "panel", "mirror", "mirror2"]) MAT[k].envMapIntensity = (MAT[k].userData.env || 0) * (night ? 0.45 : 1);
    outlines.material.color.set(night ? "#f3f1ec" : "#1c1d1b"); lines.material.color.copy(outlines.material.color);
    document.body.classList.toggle("night", night);
    dirty = true;
  }

  /* Cameras */
  const CENTRE = new THREE.Vector3(E / 2 * M, 0.9, D / 2 * M);
  const DIR = { overview: [-0.75, 1.5, 1], plan: [0, 1, 0.0001], front: [0, 0.14, 1] };
  function insets() {
    if (innerWidth <= 760) return { l: 12, r: 12, t: 64, b: 76 };
    return { l: 24, r: $("panel").open ? 320 : 24, t: 56, b: 84 };
  }
  function pose(view) {
    if (view === "inside") {
      const at = (x) => (state.side ? W - x : x) * M, spot = clearSpot(COL + 8.2 * BAY / 16.5, FRONT - 1.33);
      const pos = new THREE.Vector3(at(spot[0]), EYE * M, spot[1] * M);
      return { fov: innerWidth < innerHeight ? 78 : 62, pos, target: new THREE.Vector3(at(px(state.mix.layout === "stagger" ? 8.7 : 10.6)), 3.5 * M, pz(10) * M).sub(pos).setLength(0.05).add(pos) };
    }
    const cam = new THREE.PerspectiveCamera(view === "plan" ? 18 : 30, innerWidth / innerHeight, 0.1, 500);
    const dir = new THREE.Vector3(...DIR[view]).normalize(), i = insets();
    const fx = (innerWidth - i.l - i.r) / innerWidth, fy = (innerHeight - i.t - i.b) / innerHeight;
    const m = 2.6, top = view === "plan" ? 4 : state.height, corners = [];
    for (const x of [-0.5, E + m]) for (const z of [-LEDGE, D + m]) for (const y of [0, top])
      if (y === 0 || z < D) corners.push(new THREE.Vector3(x * M, y * M, Math.min(z, y ? FRONT : z) * M));
    const target = CENTRE.clone();
    let lo = 5, hi = 200;
    for (let k = 0; k < 26; k++) {
      const d = (lo + hi) / 2;
      cam.position.copy(target).addScaledVector(dir, d);
      cam.lookAt(target);
      cam.updateMatrixWorld();
      const p = corners.map((c) => c.clone().project(cam));
      const ok = p.every((q) => q.z < 1 && Math.abs(q.x) <= fx && Math.abs(q.y) <= fy);
      if (ok) hi = d; else lo = d;
    }
    return { fov: cam.fov, pos: target.clone().addScaledVector(dir, hi), target };
  }
  function lens() {
    camera.aspect = innerWidth / innerHeight;
    // Centre the subject in the space the panel leaves free
    const i = insets();
    camera.setViewOffset(innerWidth, innerHeight, (i.r - i.l) / 2, state.view === "inside" ? 0 : (i.b - i.t) / 2, innerWidth, innerHeight);
    camera.updateProjectionMatrix();
  }
  let tween = null;
  function go(view, instant) {
    const from = state.view, rebuild = view !== from;
    state.view = view;
    document.body.dataset.view = view;
    document.querySelectorAll("[data-go]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.go === view)));
    const inside = view === "inside";
    mood();
    if (rebuild) build();
    const to = pose(view);
    controls.enableZoom = controls.enablePan = !inside;
    controls.rotateSpeed = (inside ? -0.35 : 0.8) * (state.invert ? -1 : 1);
    controls.minDistance = inside ? 0 : 3;
    controls.maxDistance = inside ? Infinity : 110;
    controls.maxPolarAngle = inside ? Math.PI * 0.85 : Math.PI * 0.495;
    controls.minPolarAngle = inside ? Math.PI * 0.15 : 0;
    lens();
    // Moves between outside views glide; stepping indoors is a cut, so the camera never flies through a wall
    if (instant || calm.matches || inside || from === "inside") {
      tween = null;
      camera.position.copy(to.pos); controls.target.copy(to.target); camera.fov = to.fov;
      camera.updateProjectionMatrix();
      controls.enabled = true;
    } else {
      controls.enabled = false;
      tween = { t: 0, a: { pos: camera.position.clone(), target: controls.target.clone(), fov: camera.fov }, b: to };
    }
    dirty = true;
  }

  /* Walking, with walls that stop you */
  const held = new Set();
  function blocked(x, z) {
    const r = 0.55;
    if (x < r || x > E - r || z < r || z > D - r) return true;
    return (slide < 0.9 ? solids.concat(gates) : solids).some((s) => x > s[0] - r && x < s[1] + r && z > s[2] - r && z < s[3] + r);
  }
  /* The nearest place to stand in the left room */
  function clearSpot(x, z) {
    for (let q = 0; q < 8; q += 0.25) for (let i = 0; i < (q ? 24 : 1); i++) {
      const X = x + Math.cos(i * Math.PI / 12) * q, Z = z + Math.sin(i * Math.PI / 12) * q;
      if (Z > BZ && Z < FRONT - 0.9 && X < FIBRE_X && !blocked(X, Z)) return [X, Z];
    }
    return [x, z];
  }
  function walk(dt) {
    const f = (held.has("f") ? 1 : 0) - (held.has("b") ? 1 : 0), s = (held.has("r") ? 1 : 0) - (held.has("l") ? 1 : 0);
    if (!f && !s) return;
    const dir = controls.target.clone().sub(camera.position);
    const a = Math.atan2(dir.x, dir.z), step = 6 * dt / Math.hypot(f, s);
    const dx = (Math.sin(a) * f - Math.cos(a) * s) * step, dz = (Math.cos(a) * f + Math.sin(a) * s) * step;
    const x = camera.position.x / M, z = camera.position.z / M;
    const mx = blocked(x + dx, z) ? 0 : dx, mz = blocked(x + mx, z + dz) ? 0 : dz;
    for (const p of [camera.position, controls.target]) { p.x += mx * M; p.z += mz * M; }
    dirty = true;
  }
  document.querySelectorAll("[data-walk]").forEach((b) => {
    const k = b.dataset.walk;
    b.addEventListener("pointerdown", (e) => { b.setPointerCapture(e.pointerId); held.add(k); });
    for (const n of ["pointerup", "pointercancel", "lostpointercapture", "blur"]) b.addEventListener(n, () => held.delete(k));
    b.addEventListener("contextmenu", (e) => e.preventDefault());
    b.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); held.add(k); } });
    b.addEventListener("keyup", () => held.delete(k));
  });
  const KEYS = { w: "f", s: "b", a: "l", d: "r", arrowup: "f", arrowdown: "b", arrowleft: "l", arrowright: "r" };
  addEventListener("keydown", (e) => {
    if (e.target.matches("input, select, summary") || e.ctrlKey || e.metaKey || e.altKey) return;
    const key = e.key.toLowerCase();
    if (state.view === "inside") {
      if (KEYS[key]) { held.add(KEYS[key]); e.preventDefault(); }
      return;
    }
    const o = camera.position.clone().sub(controls.target), sp = new THREE.Spherical().setFromVector3(o);
    if (key === "arrowleft") sp.theta -= 0.1; else if (key === "arrowright") sp.theta += 0.1;
    else if (key === "arrowup") sp.phi -= 0.08; else if (key === "arrowdown") sp.phi += 0.08;
    else if (key === "+" || key === "=") sp.radius *= 0.92; else if (key === "-") sp.radius *= 1.08;
    else return;
    e.preventDefault();
    if (tween) return;
    sp.phi = Math.min(Math.max(sp.phi, 0.001), controls.maxPolarAngle);
    camera.position.copy(controls.target).add(o.setFromSpherical(sp));
    dirty = true;
  });
  addEventListener("keyup", (e) => { const k = KEYS[e.key.toLowerCase()]; if (k) held.delete(k); });
  addEventListener("blur", () => held.clear());

  /* Controls */
  document.querySelectorAll("[data-go]").forEach((b) => b.addEventListener("click", () => go(b.dataset.go)));
  $("sizes").addEventListener("change", (e) => { state.sizes = e.target.checked; drawLabels(); dirty = true; });
  $("invert").addEventListener("change", (e) => { state.invert = e.target.checked; controls.rotateSpeed *= -1; });
  $("dims").addEventListener("change", (e) => { state.dims = e.target.checked; drawLabels(); dirty = true; });
  $("door").addEventListener("change", (e) => { state.open = e.target.checked; dirty = true; });
  /* Styles and the mix-and-match panel, built from styles.js */
  const make = (tag, props, ...kids) => { const el = Object.assign(document.createElement(tag), props); el.append(...kids); return el; };
  for (const [id, st] of Object.entries(STYLES)) {
    const strip = make("i", {});
    for (const k of ["wall", "accentColor", "fabric", "finish"]) { const b = make("b", {}); b.style.background = PARTS[k].options[st[k]].color; strip.append(b); }
    const input = make("input", { type: "radio", name: "style", value: id });
    input.addEventListener("change", () => { const { name, ...mix } = STYLES[id]; setMix(mix); });
    $("styles").append(make("label", {}, input, make("span", {}, strip, `${id}. ${st.name}`)));
  }
  for (const [key, part] of Object.entries(PARTS)) {
    if (!part.swatch) {
      const sel = make("select", { id: "part-" + key }, ...Object.entries(part.options).map(([v, o]) => make("option", { value: v, textContent: o.name })));
      sel.addEventListener("change", () => setMix({ [key]: sel.value }));
      $("parts").append(make("label", { className: "pick" }, part.label, sel));
      continue;
    }
    const dots = make("div", { className: "dots" });
    for (const [v, o] of Object.entries(part.options)) {
      const input = make("input", { type: "radio", name: "part-" + key, value: v, title: o.name }), dot = make("span", {});
      input.setAttribute("aria-label", o.name);
      dot.style.background = o.second && key === "fabric" ? `linear-gradient(135deg, ${o.color} 50%, ${o.second} 50%)` : o.color;
      input.addEventListener("change", () => setMix({ [key]: v }));
      dots.append(make("label", {}, input, dot));
    }
    $("parts").append(make("fieldset", {}, make("legend", {}, part.label + ": ", make("span", { id: "name-" + key })), dots));
  }
  function showMix() {
    const same = Object.keys(STYLES).find((id) => Object.keys(PARTS).every((k) => STYLES[id][k] === state.mix[k]));
    document.querySelectorAll("[name=style]").forEach((n) => { n.checked = n.value === same; });
    $("mixName").textContent = same ? "" : "(your own mix)";
    for (const [key, part] of Object.entries(PARTS)) {
      if (part.swatch) {
        document.querySelectorAll(`[name=part-${key}]`).forEach((n) => { n.checked = n.value === state.mix[key]; });
        $("name-" + key).textContent = pick(key).name;
      } else $("part-" + key).value = state.mix[key];
    }
  }
  function setMix(change) {
    Object.assign(state.mix, change);
    try { history.replaceState(null, "", "#" + new URLSearchParams(state.mix)); } catch (e) { /* the address is only a convenience */ }
    build(); mood(); showMix();
  }
  showMix();
  $("shuffle").addEventListener("click", () => setMix(Object.fromEntries(Object.entries(PARTS).map(([k, p]) => {
    const keys = Object.keys(p.options).filter((v) => v !== "bare");
    return [k, keys[Math.floor(Math.random() * keys.length)]];
  }))));
  $("copy").addEventListener("click", async (e) => {
    const btn = e.currentTarget, url = location.href.split("#")[0] + "#" + new URLSearchParams(state.mix);
    try { await navigator.clipboard.writeText(url); btn.textContent = "Link copied"; }
    catch (err) { btn.textContent = "Copy it from the address bar"; }
    setTimeout(() => { btn.textContent = "Copy link to this mix"; }, 2500);
  });
  $("evening").addEventListener("change", (e) => { state.evening = e.target.checked; mood(); });
  $("points").addEventListener("change", (e) => { state.points = e.target.checked; build(); });
  $("other").addEventListener("click", () => {
    state.side = camera.position.x / M > W / 2 ? 0 : 1;
    go("inside", true);
  });
  $("furniture").addEventListener("change", (e) => { state.furniture = e.target.checked; build(); });
  $("person").addEventListener("change", (e) => { state.person = e.target.checked; build(); });
  $("guess").addEventListener("change", (e) => { state.guess = e.target.checked; build(); });
  $("save").addEventListener("click", async () => {
    const btn = $("save"), was = state.view;
    btn.disabled = true;
    $("status").textContent = "Preparing file…";
    try {
      // Full-height walls and the ceiling go in the file, whatever view is showing
      state.view = "inside"; build();
      const data = await new GLTFExporter().parseAsync(root, { binary: true });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([data], { type: "model/gltf-binary" }));
      a.download = (C.title || "room").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + ".glb";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
      $("status").textContent = "Saved to your downloads. It opens in Blender and other 3D programs.";
    } catch (err) {
      console.error(err);
      $("status").textContent = "The file could not be made. Reload the page and try again.";
    }
    state.view = was; build();
    btn.disabled = false;
  });
  if (innerWidth <= 760) $("panel").open = false;
  $("panel").addEventListener("toggle", () => { if (innerWidth <= 760) return;
    if (state.view === "inside") { lens(); dirty = true; } else go(state.view);
  });

  function resize() {
    renderer.setPixelRatio(Math.min(devicePixelRatio, innerWidth <= 760 ? 1.75 : 2));
    renderer.setSize(innerWidth, innerHeight, false);
    if (state.view === "inside") { lens(); camera.fov = pose("inside").fov; camera.updateProjectionMatrix(); }
    else go(state.view, true);
    tags.forEach((d) => { d.w = d.h = 0; });
    dirty = true;
  }
  addEventListener("resize", resize);
  if (document.fonts) document.fonts.ready.then(() => { tags.forEach((d) => { d.w = d.h = 0; }); dirty = true; });
  controls.addEventListener("change", () => { dirty = true; });

  /* Draws only when something changed, to spare phone batteries */
  let last = performance.now();
  function frame(now) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    if (tween) {
      tween.start = tween.start || now;
      tween.t = Math.min((now - tween.start) / 900, 1);
      const k = 1 - Math.pow(1 - tween.t, 4), { a, b } = tween;
      controls.target.lerpVectors(a.target, b.target, k);
      const sa = new THREE.Spherical().setFromVector3(a.pos.clone().sub(a.target)), sb = new THREE.Spherical().setFromVector3(b.pos.clone().sub(b.target));
      let dth = sb.theta - sa.theta;
      dth = Math.atan2(Math.sin(dth), Math.cos(dth));
      const s = new THREE.Spherical(sa.radius + (sb.radius - sa.radius) * k, sa.phi + (sb.phi - sa.phi) * k, sa.theta + dth * k);
      camera.position.setFromSpherical(s).add(controls.target);
      camera.fov = a.fov + (b.fov - a.fov) * k;
      camera.updateProjectionMatrix();
      camera.lookAt(controls.target);
      dirty = true;
      if (tween.t === 1) { tween = null; controls.enabled = true; }
    } else {
      if (state.view === "inside") walk(dt);
      controls.update();
    }
    const want = state.open ? 1 : 0;
    if (slide !== want) {
      slide = calm.matches || Math.abs(want - slide) < 0.004 ? want : slide + (want - slide) * (1 - Math.exp(-7 * dt));
      applySlide();
      dirty = true;
    }
    if (dirty) { dirty = false; camera.updateMatrixWorld(); placeLabels(); if (state.mix.floor === "gloss") drawMirror(); renderer.render(scene, camera); }
    requestAnimationFrame(frame);
  }
  /* Page set-up that depends on the measurements */
  $("other").hidden = !PAIR;
  if (!VD) { $("part-veranda").parentElement.hidden = true; }
  $("stage").setAttribute("aria-label", `3D model of a furnished bedroom, ${feet(BAY)} by ${feet(DEPTH)}, with a ${feet(BATH_W)} by ${feet(BATH_D)} bathroom behind it${PAIR ? ", the same room mirrored on its right" : ""}${VD ? ` and a ${feet(VD)} veranda in front` : ""}. Arrow keys turn the model, plus and minus zoom.`);
  for (const line of [...C.assumed, "Door height, set to 7′", "Position of the two doors, against the back wall", "Glass split into four sliding panels", PAIR && "The right room, mirrored from the left", VD && "Veranda railing, set to 3′6″ high"]) {
    if (line) { const li = document.createElement("li"); li.textContent = line; $("assumed").append(li); }
  }
  build();
  resize();
  // room.html?view=inside&show=sizes,evening opens straight to a view; scripts/check.py uses it too
  const ask = new URLSearchParams(location.search);
  for (const id of (ask.get("show") || "").split(",")) if (id && $(id) && $(id).type === "checkbox") $(id).click();
  if (["plan", "front", "inside"].includes(ask.get("view"))) go(ask.get("view"), true);
  if (ask.has("check")) window.RoomCheck = { C, state, setMix, STYLES, PARTS, blocked, leftOut, bathPlan, go, get pieces() { return pieces; }, get plan() { return fits.get(fitKey()); }, get solids() { return solids; },
    size: { HALF, W, E, D, BZ, FRONT, OUT, IN, PL, COL, VD }, camera, M, doors(v) { slide = v; state.open = !!v; applySlide(); dirty = true; } };
  requestAnimationFrame(frame);
})();
