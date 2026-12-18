import * as THREE from 'three';
import { gsap } from 'gsap';
import { Sound } from './audio.js';

const MSGS = [
  ['I', 'Mais um ano chega ao fim...'],
  ['II', 'Entre desafios, risadas e momentos inesperados, sou grato por ter compartilhado essa jornada com você.'],
  ['III', 'Obrigado por cada conversa, cada brincadeira e cada lembrança construída.'],
  ['IV', 'Que nunca nos faltem motivos para continuar nossas aventuras.'],
];

const params = new URLSearchParams(location.search);
const MOBILE = matchMedia('(pointer:coarse)').matches || Math.min(innerWidth, innerHeight) < 600;
const Q = MOBILE ? 0.55 : 1; // fator de quantidade de partículas/objetos
const $ = s => document.querySelector(s);
const rand = (a, b) => a + Math.random() * (b - a);

// ---------- renderer / cena ----------
const renderer = new THREE.WebGLRenderer({ canvas: $('#c'), antialias: !MOBILE, powerPreference: 'high-performance' });
let pr = Math.min(devicePixelRatio, MOBILE ? 1.5 : 1.75);
renderer.setPixelRatio(pr);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.shadowMap.autoUpdate = false; // cena estática: sombra calculada uma vez

const scene = new THREE.Scene();
const FOG = new THREE.Color('#8c98a8');
scene.fog = new THREE.FogExp2(FOG, 0.0042);
const camera = new THREE.PerspectiveCamera(50, 1, 0.5, 2500);

function tex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}
const speckle = (g, w, h, n, a) => { for (let i = 0; i < n; i++) { const v = Math.random() * 255 | 0; g.fillStyle = `rgba(${v},${v},${v},${a})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } };

const stoneTex = tex(512, 512, (g, w, h) => {
  g.fillStyle = '#3c3f43'; g.fillRect(0, 0, w, h);
  const rows = 8, bh = h / rows;
  for (let r = 0; r < rows; r++) for (let x = -(r % 2) * 34; x < w;) { const bw = 52 + Math.random() * 40, v = 92 + Math.random() * 38 | 0; g.fillStyle = `rgb(${v},${v + 2},${v + 6})`; g.fillRect(x + 2, r * bh + 2, bw - 4, bh - 4); x += bw; }
  speckle(g, w, h, 12000, 0.07);
  for (let i = 0; i < 46; i++) { const x = Math.random() * w, gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(25,27,30,.35)'); gr.addColorStop(1, 'rgba(25,27,30,0)'); g.fillStyle = gr; g.fillRect(x, Math.random() * h * .4, 2 + Math.random() * 7, h); }
});
stoneTex.repeat.set(26, 2.2);

const plasterTex = tex(256, 256, (g, w, h) => {
  g.fillStyle = '#c4b293'; g.fillRect(0, 0, w, h); speckle(g, w, h, 3000, .08);
  g.fillStyle = '#3a2a1e'; g.fillRect(0, h - 8, w, 8); g.fillRect(0, 0, 6, h); g.fillRect(w - 6, 0, 6, h); g.fillRect(0, h * .5, w, 6);
  for (const x of [w / 3, 2 * w / 3]) g.fillRect(x - 3, 0, 6, h);
  g.strokeStyle = '#3a2a1e'; g.lineWidth = 5; g.beginPath(); g.moveTo(6, h * .5 + 30); g.lineTo(36, h * .5 + 3); g.moveTo(w - 6, h * .5 + 30); g.lineTo(w - 36, h * .5 + 3); g.stroke();
});
const muscleTex = tex(512, 512, (g, w, h) => {
  g.fillStyle = '#6a1712'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) {
    const x = Math.random() * w; g.lineWidth = 1 + Math.random() * 3.5;
    g.strokeStyle = Math.random() < .5 ? `rgba(200,90,70,${.15 + Math.random() * .3})` : `rgba(30,4,3,${.25 + Math.random() * .4})`;
    g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + rand(-40, 40), h * .33, x + rand(-40, 40), h * .66, x + rand(-15, 15), h); g.stroke();
  }
});
const snowTex = tex(256, 256, (g, w, h) => { g.fillStyle = '#dfe5ec'; g.fillRect(0, 0, w, h); speckle(g, w, h, 5000, .05); });
snowTex.repeat.set(40, 40);
const dotTex = tex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.3, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
const mistTex = tex(512, 128, (g, w, h) => {
  for (let i = 0; i < 70; i++) { const x = Math.random() * w, y = h * rand(.35, .7), r = rand(20, 60); for (const dx of [-w, 0, w]) { const gr = g.createRadialGradient(x + dx, y, 0, x + dx, y, r); gr.addColorStop(0, 'rgba(255,255,255,.22)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(x + dx - r, y - r, r * 2, r * 2); } }
});
const shaftTex = tex(64, 256, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = 'destination-in'; const gx = g.createLinearGradient(0, 0, w, 0); gx.addColorStop(0, 'rgba(0,0,0,0)'); gx.addColorStop(.5, 'rgba(0,0,0,1)'); gx.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gx; g.fillRect(0, 0, w, h);
});

// ---------- céu ----------
const U = { uTime: { value: 0 }, uRed: { value: 0 }, uCam: { value: new THREE.Vector3() }, uPR: { value: pr }, uEye: { value: 0.35 }, uSteam: { value: 0.5 } };
const sky = new THREE.Mesh(new THREE.SphereGeometry(1800, 32, 16), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, uniforms: { uTime: U.uTime, uRed: U.uRed },
  vertexShader: `varying vec3 vDir; void main(){ vDir=normalize(position); vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position=p.xyww; }`,
  fragmentShader: `uniform float uTime,uRed; varying vec3 vDir;
  float h21(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
  float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*n2(p);p*=2.03;a*=.5;}return v;}
  void main(){ vec3 d=normalize(vDir); float h=d.y;
    vec3 top=vec3(.13,.16,.21), hor=vec3(.549,.596,.659);
    vec3 col=mix(hor,top,smoothstep(-.02,.55,h));
    vec2 uv=d.xz/(max(h,.04)+.18)*1.3+vec2(uTime*.010,uTime*.004);
    float c=fbm(uv), c2=fbm(uv*1.7+3.1);
    col=mix(col,col*.5,smoothstep(.42,.9,c)*smoothstep(.02,.3,h));
    col+=vec3(.10,.11,.13)*smoothstep(.45,.8,c2)*(1.-smoothstep(.0,.5,h));
    float g=pow(max(dot(d,normalize(vec3(0.,.12,-1.))),0.),10.);
    col+=vec3(.20,.21,.24)*g + vec3(1.,.36,.12)*g*uRed*1.4 + vec3(.55,.12,.05)*uRed*(1.-smoothstep(0.,.4,h))*.8;
    gl_FragColor=vec4(pow(col,vec3(2.2)),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`,
}));
sky.renderOrder = -1; sky.frustumCulled = false; scene.add(sky);

// ---------- luzes ----------
scene.add(new THREE.HemisphereLight('#a9b8cf', '#e3e8ef', 1.25));
const moon = new THREE.DirectionalLight('#cfdcf0', 1.5);
moon.position.set(-90, 150, 70); moon.target.position.set(0, 0, -40);
moon.castShadow = true; moon.shadow.mapSize.set(MOBILE ? 1024 : 2048, MOBILE ? 1024 : 2048);
Object.assign(moon.shadow.camera, { left: -130, right: 130, top: 130, bottom: -130, near: 10, far: 450 }); moon.shadow.bias = -0.0008; moon.shadow.normalBias = 0.5;
scene.add(moon, moon.target);

// ---------- chão e rua ----------
const ground = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), new THREE.MeshStandardMaterial({ map: snowTex, color: '#eef2f7', roughness: 1 }));
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
const road = new THREE.Mesh(new THREE.PlaneGeometry(13, 190), new THREE.MeshStandardMaterial({ color: '#a7aeb7', roughness: 1, map: snowTex }));
road.rotation.x = -Math.PI / 2; road.position.set(0, 0.04, -20); road.receiveShadow = true; scene.add(road);

// ---------- muralha (arco gigante) ----------
const R = 300, WH = 64, CZ = 180, TH = 2.5;
const wallMat = new THREE.MeshStandardMaterial({ map: stoneTex, bumpMap: stoneTex, bumpScale: 2.5, roughness: .95, side: THREE.BackSide, color: '#b7bcc4' });
const wall = new THREE.Mesh(new THREE.CylinderGeometry(R, R, WH, 180, 1, true, Math.PI - TH / 2, TH), wallMat);
wall.position.set(0, WH / 2, CZ); wall.receiveShadow = true; scene.add(wall);
const rim = new THREE.Mesh(new THREE.CylinderGeometry(R - 1.2, R - 1.2, 1.6, 180, 1, true, Math.PI - TH / 2, TH), new THREE.MeshStandardMaterial({ color: '#f4f7fb', roughness: 1, side: THREE.BackSide }));
rim.position.set(0, WH + 0.2, CZ); scene.add(rim);
const ledge = new THREE.Mesh(new THREE.CylinderGeometry(R - 2.2, R - 2.2, 2.2, 180, 1, true, Math.PI - TH / 2, TH), new THREE.MeshStandardMaterial({ color: '#6d7279', roughness: 1, side: THREE.BackSide }));
ledge.position.set(0, WH - 6, CZ); scene.add(ledge);
{ // pilastras ao longo da muralha
  const n = 34, geo = new THREE.BoxGeometry(5, WH, 3), m = new THREE.InstancedMesh(geo, wallMat.clone(), n); m.material.side = THREE.FrontSide;
  const o = new THREE.Object3D();
  for (let i = 0; i < n; i++) { const a = Math.PI - TH / 2 + (i + .5) * TH / n; o.position.set(Math.sin(a) * (R - 1.4), WH / 2, CZ + Math.cos(a) * (R - 1.4)); o.rotation.y = a; o.updateMatrix(); m.setMatrixAt(i, o.matrix); }
  m.receiveShadow = true; scene.add(m);
}
{ // portão de Shiganshina
  const sh = new THREE.Shape(); sh.moveTo(-10, 0); sh.lineTo(-10, 16); sh.absarc(0, 16, 10, Math.PI, 0, true); sh.lineTo(10, 0); sh.lineTo(-10, 0);
  const gate = new THREE.Mesh(new THREE.ShapeGeometry(sh, 24), new THREE.MeshStandardMaterial({ color: '#16181c', roughness: 1 }));
  gate.position.set(0, 0, -119.4); scene.add(gate);
  const fr = new THREE.Shape(); fr.moveTo(-13, 0); fr.lineTo(-13, 16); fr.absarc(0, 16, 13, Math.PI, 0, true); fr.lineTo(13, 0); fr.lineTo(-13, 0);
  const frame = new THREE.Mesh(new THREE.ShapeGeometry(fr, 24), new THREE.MeshStandardMaterial({ color: '#7d828a', roughness: 1 }));
  frame.position.set(0, 0, -119.6); scene.add(frame);
}

// ---------- casas medievais ----------
const glowPts = []; // [x,y,z,r,g,b,size,phase]
const lot = [];
{
  const box = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0);
  const roofG = new THREE.ConeGeometry(.72, 1, 4, 1).rotateY(Math.PI / 4).translate(0, .5, 0);
  for (let z = 52; z > -100; z -= rand(13, 17)) for (const side of [-1, 1]) for (let k = 0; k < 7; k++) {
    const x = side * (12 + k * rand(12, 15) + rand(0, 3)); if (Math.abs(x) > 110 || Math.random() < .12) continue;
    lot.push({ x, z: z + rand(-3, 3), w: rand(7, 11), d: rand(7, 10), h: rand(6, 13), ry: rand(-.08, .08) });
  }
  const N = Math.round(lot.length * (MOBILE ? .75 : 1)); lot.length = N;
  const bodies = new THREE.InstancedMesh(box, new THREE.MeshStandardMaterial({ map: plasterTex, roughness: .95 }), N);
  const roofs = new THREE.InstancedMesh(roofG, new THREE.MeshStandardMaterial({ color: '#eef3f9', roughness: 1 }), N);
  const winG = new THREE.PlaneGeometry(1.3, 1.8); const wins = []; const o = new THREE.Object3D();
  lot.forEach((b, i) => {
    o.position.set(b.x, 0, b.z); o.rotation.set(0, b.ry, 0); o.scale.set(b.w, b.h, b.d); o.updateMatrix(); bodies.setMatrixAt(i, o.matrix);
    o.position.y = b.h; o.scale.set(b.w * 1.02, rand(4, 7), b.d * 1.02); o.updateMatrix(); roofs.setMatrixAt(i, o.matrix);
    const cols = b.w > 9 ? 3 : 2, rows = b.h > 10 ? 2 : 1;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      if (Math.random() < .3) continue;
      const wx = b.x + (c - (cols - 1) / 2) * (b.w / cols), wy = 2.6 + r * 4.5, wz = b.z + b.d / 2 + .05;
      wins.push([wx, wy, wz]); glowPts.push([wx, wy, wz + .6, 1, .62, .28, rand(5, 8), Math.random() * 6.28]);
    }
  });
  bodies.castShadow = bodies.receiveShadow = roofs.castShadow = roofs.receiveShadow = true;
  const wm = new THREE.InstancedMesh(winG, new THREE.MeshBasicMaterial({ color: '#ffb35a' }), wins.length);
  wins.forEach((p, i) => { o.position.set(...p); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); o.updateMatrix(); wm.setMatrixAt(i, o.matrix); });
  scene.add(bodies, roofs, wm);
}
// pinheiros nevados
{
  const n = Math.round(70 * Q), cone = new THREE.ConeGeometry(1, 1, 7).translate(0, .5, 0);
  const green = new THREE.InstancedMesh(cone, new THREE.MeshStandardMaterial({ color: '#1d3326', roughness: 1 }), n * 2);
  const o = new THREE.Object3D(); let j = 0;
  for (let i = 0; i < n; i++) {
    const x = (Math.random() < .5 ? -1 : 1) * rand(10, 130), z = rand(-112, 70), s = rand(.8, 1.6);
    if (lot.some(b => Math.abs(b.x - x) < b.w * .8 && Math.abs(b.z - z) < b.d * .8) || Math.abs(x) < 9) continue;
    for (const [y, r, h] of [[0, 3.2, 7], [4, 2.3, 6]]) { o.position.set(x, y * s, z); o.scale.set(r * s, h * s, r * s); o.updateMatrix(); green.setMatrixAt(j++, o.matrix); }
  }
  green.count = j; green.castShadow = true; scene.add(green);
}
// árvore de Natal na praça + lampiões
{
  const g = new THREE.Group(); g.position.set(-15, 0, -96);
  const mat = new THREE.MeshStandardMaterial({ color: '#173323', roughness: .9 });
  [[0, 6, 10], [6, 4.6, 8], [11, 3.2, 6.5], [15, 1.8, 4.5]].forEach(([y, r, h]) => { const c = new THREE.Mesh(new THREE.ConeGeometry(r, h, 10), mat); c.position.y = y + h / 2; c.castShadow = true; g.add(c); });
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(.9), new THREE.MeshBasicMaterial({ color: '#ffe7a3' })); star.position.y = 20.3; g.add(star);
  scene.add(g); glowPts.push([-15, 20.3, -96, 1, .85, .45, 14, 0]);
  for (let i = 0; i < 46; i++) { const t = i / 46, y = 1.5 + t * 17, r = (1 - t) * 5.6 + .4, a = t * 26; const hue = [[1, .3, .2], [1, .8, .35], [.5, .8, 1], [1, .55, .2]][i % 4]; glowPts.push([-15 + Math.cos(a) * r, y, -96 + Math.sin(a) * r, ...hue, 2.6, Math.random() * 6.28]); }
}
const lamps = [];
[[-7.5, 30], [7.5, 4], [-7.5, -24], [7.5, -52], [-7.5, -80]].slice(0, MOBILE ? 3 : 5).forEach(([x, z], i) => {
  const post = new THREE.Mesh(new THREE.CylinderGeometry(.15, .2, 5), new THREE.MeshStandardMaterial({ color: '#222' })); post.position.set(x, 2.5, z); scene.add(post);
  glowPts.push([x, 5.2, z, 1, .7, .35, 9, i]);
  if (i < (MOBILE ? 2 : 4)) { const L = new THREE.PointLight('#ffae5c', 60, 45, 1.6); L.position.set(x, 5.3, z); scene.add(L); lamps.push(L); }
});

// ---------- pontos de luz quente (janelas, lampiões, enfeites) ----------
function glowPoints(list, uniformsExtra = {}) {
  const n = list.length, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), sz = new Float32Array(n), ph = new Float32Array(n);
  list.forEach((p, i) => { pos.set(p.slice(0, 3), i * 3); col.set(p.slice(3, 6), i * 3); sz[i] = p[6]; ph[i] = p[7]; });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aSize', new THREE.BufferAttribute(sz, 1)); g.setAttribute('aPh', new THREE.BufferAttribute(ph, 1));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true,
    uniforms: { uTime: U.uTime, uPR: U.uPR, uMap: { value: dotTex }, uGain: { value: 1 }, ...uniformsExtra },
    vertexShader: `attribute float aSize,aPh; uniform float uTime,uPR,uGain; varying vec3 vC; varying float vA;
      void main(){ vec4 mv=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mv;
        float fl=.82+.18*sin(uTime*7.+aPh)*sin(uTime*2.3+aPh*1.7);
        gl_PointSize=min(aSize*uPR*300./-mv.z, 220.); vC=color*fl; vA=uGain*exp(-(-mv.z)*.0035); }`,
    fragmentShader: `uniform sampler2D uMap; varying vec3 vC; varying float vA; void main(){ gl_FragColor=vec4(vC*texture2D(uMap,gl_PointCoord).a*vA,1.); }`,
  });
  const p = new THREE.Points(g, m); p.frustumCulled = false; return p;
}
scene.add(glowPoints(glowPts));

// ---------- Titã Colossal ----------
const titan = new THREE.Group(); titan.position.set(0, -30, -165); scene.add(titan);
{ // corpo sem pele: músculos vermelhos, tendões claros, cabeça pequena careca com barba
  const flesh = new THREE.MeshStandardMaterial({ map: muscleTex, bumpMap: muscleTex, bumpScale: 3, roughness: .5, color: '#f0b8ae', emissive: '#4a0805', emissiveIntensity: .35 });
  const tendon = new THREE.MeshStandardMaterial({ color: '#e9c6a4', roughness: .6, emissive: '#3a2010', emissiveIntensity: .2 });
  const skin = new THREE.MeshStandardMaterial({ color: '#d9ab8e', roughness: .7 });
    const dark = new THREE.MeshStandardMaterial({ color: '#1a0706', roughness: 1 });
  const band = new THREE.MeshStandardMaterial({ color: '#f1e8dc', roughness: .8 });
  const S = (r, w = 24, h = 16) => new THREE.SphereGeometry(r, w, h);
  const add = (geo, mat, p, s, r) => { const m = new THREE.Mesh(geo, mat); m.position.set(...p); if (s) m.scale.set(...s); if (r) m.rotation.set(...r); titan.add(m); return m; };
  const limb = (mat, a, b, r) => { // cápsula entre dois pontos
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), len = A.distanceTo(B);
    const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 6, 16), mat); m.position.copy(A).add(B).multiplyScalar(.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()); titan.add(m); return m;
  };
  // tronco
  add(S(1, 40, 24), flesh, [0, 99, 0], [27, 17, 12]);            // caixa torácica
  add(S(1, 32, 20), flesh, [0, 76, 0], [19, 24, 10]);            // abdômen
  add(S(1, 32, 16), flesh, [0, 55, 0], [21, 12, 11]);            // quadril
  add(S(1, 32, 16), flesh, [0, 112, -2], [30, 7, 10], [0, 0, 0]); // trapézio
  add(new THREE.BoxGeometry(1.6, 44, 1), tendon, [0, 82, 10.6]);  // linha alba
  add(new THREE.ConeGeometry(6, 10, 3), tendon, [0, 109, 10.5], [1, 1, .3], [Math.PI, 0, 0]); // esterno
  for (const s of [-1, 1]) {
    add(S(1), flesh, [s * 10, 101, 8.5], [11, 7.5, 4.5], [0, 0, s * .12]);                 // peitoral
    for (let k = 0; k < 4; k++) add(S(1, 16, 12), flesh, [s * 4.6, 91 - k * 6.6, 9.4 - k * .2], [3.9, 3.1, 1.9]); // abdominais
    add(new THREE.BoxGeometry(1.2, 30, 1), tendon, [s * 12, 64, 8.2], null, [0, 0, s * .55]); // faixa inguinal
    add(S(8.5), flesh, [s * 28, 107, 0], [1, 1.1, 1]);                                     // deltoide
    limb(flesh, [s * 30, 104, 0], [s * 34, 76, 1], 5.6);                                    // braço
    limb(flesh, [s * 34, 74, 1], [s * 35, 47, 4], 4.6);                                     // antebraço
    add(new THREE.CylinderGeometry(4.4, 4.4, 2.2, 16), band, [s * 35, 47.5, 4]);           // faixa do pulso
    limb(flesh, [s * 35, 46, 4], [s * 35, 37, 5], 3.4);                                     // mão
    limb(flesh, [s * 10, 50, 1], [s * 11, 24, 2], 7.5);                                     // coxa
    add(S(5), tendon, [s * 11, 22, 7], [1, 1, .5]);                                        // joelho
    limb(flesh, [s * 11, 20, 2], [s * 11, 2, 0], 5.5);                                     // canela
    add(new THREE.CylinderGeometry(5.8, 5.8, 3, 16), band, [s * 11, 3, 0]);                // faixa do tornozelo
  }
  // pescoço e cabeça: careca com rachaduras, músculo exposto nas bochechas/mandíbula, dentes à mostra
  limb(flesh, [0, 106, 0], [0, 119, 1], 6.6);
  const faceTex = tex(512, 640, (g, w, h) => {
    const X = f => f * w, Y = f => f * h;
    g.fillStyle = '#9c1d15'; g.fillRect(0, 0, w, h); // músculo
    for (let i = 0; i < 700; i++) { const x = Math.random() * w; g.lineWidth = 1 + Math.random() * 2.5; g.strokeStyle = Math.random() < .5 ? `rgba(235,95,70,${.2 + Math.random() * .3})` : `rgba(40,4,3,${.3 + Math.random() * .4})`; g.beginPath(); g.moveTo(x, Y(.4)); g.quadraticCurveTo(x + rand(-30, 30), Y(.7), x + rand(-20, 20), h); g.stroke(); }
    const skinShape = (pts, close = true) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y))); if (close) g.closePath(); g.fillStyle = '#d6b086'; g.fill(); g.strokeStyle = '#2a1208'; g.lineWidth = 3; g.stroke(); };
    // crânio + têmporas
    skinShape([[0, 0], [1, 0], [1, .62], [.9, .6], [.86, .47], [.56, .45], [.5, .5], [.44, .45], [.14, .47], [.1, .6], [0, .62]]);
    // nariz
    skinShape([[.45, .45], [.55, .45], [.56, .66], [.6, .71], [.54, .74], [.5, .72], [.46, .74], [.4, .71], [.44, .66]]);
    // maçãs do rosto (faixa diagonal até o canto da boca)
    for (const s of [0, 1]) { const m = x => s ? 1 - x : x; skinShape([[m(.04), .55], [m(.12), .58], [m(.24), .74], [m(.3), .8], [m(.27), .84], [m(.17), .74], [m(.04), .64]]); }
    // contorno dos lábios
    g.beginPath(); g.ellipse(X(.5), Y(.81), X(.22), Y(.065), 0, 0, 6.283); g.fillStyle = '#d6b086'; g.fill(); g.strokeStyle = '#2a1208'; g.lineWidth = 3; g.stroke();
    g.fillStyle = '#9c1d15'; g.beginPath(); g.ellipse(X(.5), Y(.81), X(.19), Y(.045), 0, 0, 6.283); g.fill();
    g.fillStyle = '#f4efe2'; g.fillRect(X(.33), Y(.79), X(.34), Y(.045)); // dentes
    g.strokeStyle = '#6b5a48'; g.lineWidth = 1.5; for (let x = .33; x < .67; x += .024) { g.beginPath(); g.moveTo(X(x), Y(.79)); g.lineTo(X(x), Y(.835)); g.stroke(); }
    g.beginPath(); g.moveTo(X(.33), Y(.812)); g.lineTo(X(.67), Y(.812)); g.lineWidth = 2.5; g.strokeStyle = '#3a1a10'; g.stroke();
    // sombra da testa sobre os olhos e sobrancelhas franzidas
    const sh = g.createLinearGradient(0, Y(.4), 0, Y(.5)); sh.addColorStop(0, 'rgba(60,25,10,0)'); sh.addColorStop(1, 'rgba(60,25,10,.55)'); g.fillStyle = sh; g.fillRect(X(.12), Y(.38), X(.76), Y(.09));
    g.strokeStyle = '#2a1208'; g.lineCap = 'round';
    for (const s of [0, 1]) { const m = x => s ? 1 - x : x; g.lineWidth = 9; g.beginPath(); g.moveTo(X(m(.15)), Y(.41)); g.quadraticCurveTo(X(m(.32)), Y(.42), X(m(.47)), Y(.47)); g.stroke(); }
    g.lineWidth = 3; [[.48, .36, .47, .45], [.52, .36, .53, .45], [.5, .3, .5, .38]].forEach(([a, b, c, d]) => { g.beginPath(); g.moveTo(X(a), Y(b)); g.lineTo(X(c), Y(d)); g.stroke(); });
    // olhos pequenos e claros
    for (const s of [0, 1]) { const cx = X(s ? .66 : .34); g.fillStyle = '#c9d4dc'; g.beginPath(); g.ellipse(cx, Y(.495), X(.05), Y(.016), 0, 0, 6.283); g.fill(); g.fillStyle = '#25323a'; g.beginPath(); g.arc(cx + (s ? -4 : 4), Y(.495), 4, 0, 6.283); g.fill(); }
    // rachaduras no crânio
    g.strokeStyle = 'rgba(50,20,8,.8)'; g.lineWidth = 2;
    for (let i = 0; i < 14; i++) { let x = X(rand(.2, .8)), y = Y(rand(.02, .25)); g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += rand(-12, 12); y += rand(8, 22); g.lineTo(x, y); } g.stroke(); }
    // sombreado do crânio
    const sk = g.createRadialGradient(X(.42), Y(.15), 10, X(.5), Y(.3), X(.7)); sk.addColorStop(0, 'rgba(255,240,215,.25)'); sk.addColorStop(1, 'rgba(70,30,10,.35)'); g.globalCompositeOperation = 'multiply'; g.fillStyle = sk; g.fillRect(0, 0, w, Y(.45)); g.globalCompositeOperation = 'source-over';
  });
  const faceMat = new THREE.MeshStandardMaterial({ map: faceTex, bumpMap: faceTex, bumpScale: 1.5, roughness: .6, emissive: '#2a0402', emissiveIntensity: .3 });
  const planar = geo => { const p = geo.attributes.position, uv = geo.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 2 + .5, p.getY(i) / 2 + .5); return geo; };
  const head = new THREE.Group(); head.position.set(0, 127, 2); head.scale.set(8.5, 10.5, 8.5); titan.add(head);
  const hp = (geo, mat, p, s) => { geo.scale(...s).translate(...p); const m = new THREE.Mesh(planar(geo), mat); head.add(m); return m; };
  hp(S(1, 48, 32), faceMat, [0, 0, 0], [1, 1, 1]);
  hp(S(1, 32, 12), faceMat, [0, .12, .86], [.66, .12, .2]);   // arco das sobrancelhas
  hp(S(1, 16, 12), faceMat, [0, -.2, .93], [.1, .26, .14]);   // nariz
  hp(S(1, 24, 16), faceMat, [0, -.62, .55], [.62, .3, .45]);  // queixo/mandíbula
  for (const s of [-1, 1]) add(S(1, 16, 12), skin, [s * 8.4, 126.4, 1], [1.2, 2.8, .9]); // orelhas
  titan.traverse(m => { if (m.isMesh) m.material.fog = true; });
  const HY = 120;
  // olhos brilhantes + vapor
  titan.add(glowPoints([[-2.7, 126.9, 10.6, .85, .9, 1, 1.6, 0], [2.7, 126.9, 10.6, .85, .9, 1, 1.6, 1]], { uGain: U.uEye }));
  const n = Math.round(160 * Q), pos = new Float32Array(n * 3), rnd = new Float32Array(n);
  for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, r = rand(10, 34); pos.set([Math.cos(a) * r, HY - 30 + Math.random() * 14, Math.sin(a) * r * .6], i * 3); rnd[i] = Math.random(); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aR', new THREE.BufferAttribute(rnd, 1));
  const steam = new THREE.Points(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uTime: U.uTime, uPR: U.uPR, uMap: { value: dotTex }, uSteam: U.uSteam, uRed: U.uRed },
    vertexShader: `attribute float aR; uniform float uTime,uPR,uSteam; varying float vA;
      void main(){ float life=fract(uTime*(.035+.03*aR)+aR); vec3 p=position; p.y+=life*70.; p.xz*=1.+life*1.3; p.x+=sin(uTime*.3+aR*9.)*4.;
        vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; gl_PointSize=min((30.+life*60.)*uPR*300./-mv.z,500.);
        vA=sin(life*3.14159)*.22*uSteam; }`,
    fragmentShader: `uniform sampler2D uMap; uniform float uRed; varying float vA; void main(){ vec3 c=mix(vec3(.82,.84,.88),vec3(1.,.55,.35),uRed*.6); gl_FragColor=vec4(c,texture2D(uMap,gl_PointCoord).a*vA); }`,
  }));
  steam.frustumCulled = false; titan.add(steam);
}

// ---------- névoa volumétrica e raios de luz ----------
const billboards = [];
for (let i = 0; i < (MOBILE ? 4 : 7); i++) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(420, 70), new THREE.MeshBasicMaterial({ map: mistTex.clone(), transparent: true, opacity: rand(.35, .6), depthWrite: false, color: '#c9d2dd' }));
  m.material.map.needsUpdate = true; m.position.set(rand(-40, 40), rand(4, 16), 45 - i * 26); m.userData.speed = rand(.002, .006) * (i % 2 ? 1 : -1);
  scene.add(m); billboards.push(m);
}
const shafts = [];
for (let i = 0; i < 5; i++) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(rand(30, 55), 260), new THREE.MeshBasicMaterial({ map: shaftTex, transparent: true, opacity: rand(.05, .09), depthWrite: false, blending: THREE.AdditiveBlending, color: '#dbe6ff', fog: false }));
  m.position.set(rand(-150, 150), 110, rand(-140, -60)); m.userData.tilt = rand(-.35, -.15); scene.add(m); shafts.push(m);
}

// ---------- neve em três profundidades ----------
const snowMats = [];
function snowLayer(count, box, size, speed, opacity) {
  const pos = new Float32Array(count * 3), rnd = new Float32Array(count);
  for (let i = 0; i < count; i++) { pos.set([Math.random() * box, Math.random() * box, Math.random() * box], i * 3); rnd[i] = Math.random(); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aR', new THREE.BufferAttribute(rnd, 1));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uTime: U.uTime, uCam: U.uCam, uPR: U.uPR, uBox: { value: box }, uSize: { value: size }, uSpeed: { value: speed }, uOp: { value: opacity }, uWind: { value: 1 } },
    vertexShader: `attribute float aR; uniform float uTime,uPR,uBox,uSize,uSpeed,uOp,uWind; uniform vec3 uCam; varying float vA;
      void main(){ vec3 p=position; float t=uTime*uSpeed*(.7+.6*aR);
        p.y-=t; p.x+=t*.35*uWind+sin(uTime*.7+aR*40.)*1.3; p.z+=cos(uTime*.5+aR*30.)*.9;
        vec3 rel=mod(p-uCam+uBox*.5,uBox)-uBox*.5; vec4 mv=viewMatrix*vec4(uCam+rel,1.);
        gl_Position=projectionMatrix*mv; float d=-mv.z;
        gl_PointSize=clamp(uSize*uPR*(.6+.8*aR)*60./max(d,.1),0.,64.);
        vA=uOp*smoothstep(1.,6.,d)*(1.-smoothstep(uBox*.3,uBox*.5,length(rel))); }`,
    fragmentShader: `varying float vA; void main(){ float r=length(gl_PointCoord-.5); gl_FragColor=vec4(vec3(.95,.97,1.),vA*smoothstep(.5,.1,r)); }`,
  });
  const p = new THREE.Points(g, m); p.frustumCulled = false; scene.add(p); snowMats.push(m);
}
snowLayer(Math.round(1400 * Q), 40, 1.6, 3.2, .95);
snowLayer(Math.round(3500 * Q), 120, 2.2, 5, .8);
snowLayer(Math.round(4500 * Q), 340, 3.4, 7, .6);

// ---------- câmera ----------
const cam = { x: -10, y: 26, z: 95, tx: 0, ty: 26, tz: -120, fov: 50, shake: 0, roll: 0 };
const look = new THREE.Vector3();
function resize() {
  const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

// ---------- loop ----------
const sound = new Sound();
const sasEl = $('#sasageyo h2');
let last = performance.now(), slow = 0, frames = 0, sasOn = false, K = {}, tl;
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now; U.uTime.value += dt; const t = U.uTime.value;
  const portrait = camera.aspect < 1, fov = cam.fov + (portrait ? (1 - camera.aspect) * 34 : 0);
  if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
  const sx = Math.sin(t * .31) * .35 + Math.sin(t * .83) * .12, sy = Math.sin(t * .27 + 1) * .25;
  const k = cam.shake; camera.position.set(cam.x + sx + rand(-k, k), cam.y + sy + rand(-k, k) * .7, cam.z);
  look.set(cam.tx + sx * .6 + rand(-k, k) * .4, cam.ty + sy * .5, cam.tz); camera.lookAt(look); camera.rotation.z += cam.roll;
  U.uCam.value.copy(camera.position);
  billboards.forEach(b => { b.lookAt(camera.position.x, b.position.y, camera.position.z); b.material.map.offset.x += b.userData.speed * dt * 10; });
  shafts.forEach(s => { s.lookAt(camera.position.x, s.position.y, camera.position.z); s.rotation.z = s.userData.tilt; });
  lamps.forEach((L, i) => L.intensity = 55 + 10 * Math.sin(t * 9 + i * 2) * Math.sin(t * 3.7 + i));
  if (tl) { const tt = tl.time(), on = tt >= K.HIT; if (on && !sasOn) cam.shake = 1.4; sasOn = on; sound.sync(tt, !tl.paused(), K); updateUI(tt); }
  if (sasOn) { const lv = sound.level(); sasEl.style.transform = `scale(${1 + lv * .09})`; cam.shake = Math.max(cam.shake * .94, lv * 1.4); }
  renderer.render(scene, camera);
  // qualidade adaptativa
  if (++frames > 30) { if (dt > .034) slow++; else slow = Math.max(0, slow - 1); if (slow > 40 && pr > 1) { pr = Math.max(1, pr - .25); renderer.setPixelRatio(pr); U.uPR.value = pr; resize(); slow = 0; } }
}
renderer.shadowMap.needsUpdate = true;
renderer.setAnimationLoop(frame);

// ---------- roteiro cinematográfico (GSAP) ----------
const cap = $('#caption'), capP = cap.querySelector('p'), capB = cap.querySelector('b');
gsap.set('#black', { opacity: 0 });
function caption(tl, at, [num, text], hold) {
  tl.set(capB, { textContent: num }, at).set(capP, { textContent: text }, at)
    .fromTo(cap, { opacity: 0, y: 18, filter: 'blur(8px)' }, { opacity: 1, y: 0, filter: 'blur(0px)', duration: 2.2, ease: 'power2.out' }, at)
    .fromTo(capP, { letterSpacing: '.12em' }, { letterSpacing: '.01em', duration: 3, ease: 'power2.out' }, at)
    .to(cap, { opacity: 0, y: -10, filter: 'blur(6px)', duration: 1.8, ease: 'power2.in' }, at + hold);
}
function build() {
  const tl = gsap.timeline({ paused: true });
  const S = 0;
  tl.to('#bars i', { height: '6vh', duration: 3, ease: 'power2.inOut' }, S)
    // 1) aproximação lenta da muralha, revelando o gigante
    .fromTo(cam, { x: -10, y: 26, z: 95, tx: 0, ty: 22, tz: -120 }, { x: 6, y: 17, z: 45, tx: 0, ty: 30, tz: -130, duration: 16, ease: 'sine.inOut' }, S)
    .to(cam, { x: -2, y: 6, z: -5, tx: 0, ty: 46, tz: -150, duration: 16, ease: 'sine.inOut' }, S + 16)
    .to(cam, { x: 0, y: 12, z: -15, tx: 0, ty: 74, tz: -165, duration: 14, ease: 'sine.inOut' }, S + 32)
    .to(titan.position, { y: -22, duration: 10, ease: 'sine.inOut' }, S + 28)
    .to(U.uEye, { value: 1, duration: 3, ease: 'power2.out' }, S + 31)
    .to(U.uSteam, { value: 1.2, duration: 6 }, S + 31)
    .to(cam, { shake: .35, duration: .2, yoyo: true, repeat: 1 }, S + 31);
  caption(tl, S + 3.5, MSGS[0], 6.5);
  caption(tl, S + 13, MSGS[1], 9);
  caption(tl, S + 25, MSGS[2], 8);
  caption(tl, S + 36, MSGS[3], 7.5);
  // 2) mensagem final: câmera se afasta, música suaviza
  const F = S + 46;
  tl.to(cam, { x: 0, y: 30, z: 120, tx: 0, ty: 40, tz: -120, duration: 18, ease: 'sine.inOut' }, F)
    .to(U.uEye, { value: .5, duration: 6 }, F)
    .fromTo('#final', { opacity: 0, scale: .97, filter: 'blur(10px)' }, { opacity: 1, scale: 1, filter: 'blur(0px)', duration: 3.2, ease: 'power2.out' }, F + 3)
    .fromTo('#final em', { filter: 'drop-shadow(0 0 0px rgba(255,200,110,0))' }, { filter: 'drop-shadow(0 0 18px rgba(255,200,110,.8))', duration: 2.5, yoyo: true, repeat: 2, ease: 'sine.inOut' }, F + 5)
    .to('#final', { opacity: 0, filter: 'blur(8px)', duration: 2.5, ease: 'power2.in' }, F + 16.5);
  // 3) pausa cinematográfica e crescendo
  const P = F + 19.5, C = P + 2.5, HIT = C + 8;
  tl.to('#bars i', { height: '11vh', duration: 2.5, ease: 'power2.inOut' }, P)
    .to(cam, { x: 0, y: 24, z: 25, tx: 0, ty: 96, tz: -165, fov: 40, duration: HIT - C, ease: 'power2.in' }, C)
    .to(titan.position, { y: 6, duration: HIT - C, ease: 'power2.inOut' }, C)
    .to(U.uEye, { value: 2.2, duration: HIT - C, ease: 'power3.in' }, C)
    .to(U.uSteam, { value: 2.5, duration: HIT - C }, C)
    .to(U.uRed, { value: 1, duration: HIT - C, ease: 'power2.in' }, C)
    .to(cam, { shake: .5, duration: HIT - C, ease: 'power3.in' }, C)
    .to('#bars i', { height: '0vh', duration: .4, ease: 'power3.in' }, HIT - .4)
    // 4) SASAGEYO — texto e áudio disparados no mesmo instante
    .set('#sasageyo', { visibility: 'visible' }, HIT)
    .fromTo('#flash', { opacity: 1 }, { opacity: 0, duration: 1.6, ease: 'power2.out', immediateRender: false }, HIT)
    .fromTo('#burst', { opacity: 1 }, { opacity: .55, duration: 3, immediateRender: false }, HIT)
    .fromTo('#sasageyo h2', { scale: 2.4, opacity: 0, letterSpacing: '.5em' }, { scale: 1, opacity: 1, letterSpacing: '.04em', duration: .55, ease: 'expo.out' }, HIT)
    .to(cam, { x: 0, y: 30, z: 75, ty: 70, tz: -165, fov: 50, duration: 22, ease: 'sine.out' }, HIT)
    .to('#sasageyo .xmas', { opacity: 1, duration: 3 }, HIT + 16)
    .to('#sasageyo .oferta', { opacity: 1, duration: 3 }, HIT + 18.5)
    .fromTo('#sasageyo .foto', { opacity: 0, y: 24, scale: .96 }, { opacity: 1, y: 0, scale: 1, duration: 3, ease: 'power2.out', immediateRender: false }, HIT + 21)
    .fromTo('#replay', { autoAlpha: 0 }, { autoAlpha: .8, duration: 2, immediateRender: false }, HIT + 24.5);
  K = { F, P, C, HIT };
  return tl;
}

// ---------- início com ativação manual do som ----------
async function begin(withSound) {
  if (withSound) { await sound.init(); sound.setEnabled(true); sound.start(); }
  $('#snd').hidden = false; ctl.hidden = false; $('#snd').classList.toggle('off', !withSound);
  gsap.to('#intro', { opacity: 0, duration: 1.2, onComplete: () => $('#intro').remove() });
  gsap.fromTo('#black', { opacity: 1 }, { opacity: 0, duration: 3.5, ease: 'power1.inOut' });
  tl = build(); tl.play();
  window.__aot = { tl, sound };
}
$('#start').onclick = () => begin(true);
$('#nosound').onclick = () => begin(false);
$('#snd').onclick = async () => {
  const on = !sound.enabled; if (on) { await sound.init(); if (!sound.started) sound.start(); }
  sound.setEnabled(on); $('#snd').classList.toggle('off', !on);
};
$('#replay').onclick = () => { tl.restart(); };
// ---------- controles: voltar/avançar livremente ----------
const ctl = $('#ctl'), seekEl = $('#seek'), tm = $('#tm'), pp = $('#pp');
let dragging = false, wasPaused = false, hideT;
const fmt = x => `${Math.floor(x / 60)}:${String(Math.floor(x % 60)).padStart(2, '0')}`;
function updateUI(t) { if (!dragging) seekEl.value = Math.round(t / tl.duration() * 1000); tm.textContent = `${fmt(t)} / ${fmt(tl.duration())}`; pp.textContent = tl.paused() ? '▶' : '❚❚'; }
function showCtl() { if (!tl) return; ctl.classList.add('on'); clearTimeout(hideT); hideT = setTimeout(() => { if (!dragging) ctl.classList.remove('on'); }, 2800); }
function seekTo(t) { tl.seek(Math.max(0, Math.min(tl.duration(), t))); showCtl(); }
addEventListener('pointermove', showCtl); addEventListener('pointerdown', showCtl);
seekEl.addEventListener('pointerdown', () => { dragging = true; wasPaused = tl.paused(); tl.pause(); });
seekEl.addEventListener('input', () => { tl.seek(seekEl.value / 1000 * tl.duration()); showCtl(); });
seekEl.addEventListener('change', () => { dragging = false; if (!wasPaused) tl.play(); showCtl(); });
pp.onclick = () => { tl.paused(!tl.paused()); if (tl.progress() >= 1 && !tl.paused()) tl.restart(); showCtl(); };
addEventListener('keydown', e => {
  if (!tl) return;
  if (e.key === 'ArrowRight') seekTo(tl.time() + 5); else if (e.key === 'ArrowLeft') seekTo(tl.time() - 5);
  else if (e.key === ' ') { e.preventDefault(); pp.onclick(); } else return;
});
// cena viva atrás da tela de abertura
if (params.has('seek')) { begin(false); tl.seek(+params.get('seek'), false); }
