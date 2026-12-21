import * as THREE from 'three';
import { gsap } from 'gsap';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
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
const renderer = new THREE.WebGLRenderer({ canvas: $('#c'), antialias: false, powerPreference: 'high-performance' });
let pr = Math.min(devicePixelRatio, MOBILE ? 1.5 : 1.75);
renderer.setPixelRatio(pr);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.VSMShadowMap; // sombras suaves (mapa estático, calculado uma vez)
renderer.shadowMap.autoUpdate = false; // cena estática: sombra calculada uma vez

const scene = new THREE.Scene();
const FOG = new THREE.Color('#8c98a8');
scene.fog = new THREE.FogExp2(FOG, 0.0031);
const camera = new THREE.PerspectiveCamera(50, 1, 0.5, 2500);

const ANISO = Math.min(8, renderer.capabilities.getMaxAnisotropy());
function canvasTexture(c, srgb) { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = ANISO; return t; }
function tex(w, h, draw, srgb = true) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return canvasTexture(c, srgb); }
const speckle = (g, w, h, n, a, s = 2) => { for (let i = 0; i < n; i++) { const v = Math.random() * 255 | 0; g.fillStyle = `rgba(${v},${v},${v},${a})`; g.fillRect(Math.random() * w, Math.random() * h, s, s); } };
const crack = (g, x, y, n, len, col = 'rgba(15,16,18,.55)') => { g.strokeStyle = col; g.lineWidth = rand(.8, 1.8); g.beginPath(); g.moveTo(x, y); for (let k = 0; k < n; k++) { x += rand(-len, len); y += rand(len * .3, len); g.lineTo(x, y); } g.stroke(); };
// alvenaria irregular: textura de cor + mapa de relevo gerados juntos (blocos de tamanhos variados, chanfro, geada, escorrimentos, rachaduras)
function masonry(W, H, o) {
  const cC = document.createElement('canvas'), cH = document.createElement('canvas'); cC.width = cH.width = W; cC.height = cH.height = H;
  const g = cC.getContext('2d'), h = cH.getContext('2d');
  g.fillStyle = o.mortar; g.fillRect(0, 0, W, H); h.fillStyle = '#202020'; h.fillRect(0, 0, W, H);
  const rows = []; let y = 0; while (y < H) { let bh = rand(o.rowMin, o.rowMax) | 0; if (H - y - bh < o.rowMin) bh = H - y; rows.push([y, bh]); y += bh; }
  for (const [y0, bh] of rows) for (let x = -rand(0, o.colMax); x < W;) {
    const bw = rand(o.colMin, o.colMax), v = rand(o.lo, o.hi) | 0, tw = rand(-5, 5), gap = o.gap;
    for (const dx of [0, W, -W]) {
      const X = x + gap + dx, Y = y0 + gap, w = bw - gap * 2, hh = bh - gap * 2; if (X > W || X + w < 0) continue;
      g.fillStyle = `rgb(${v + tw + o.tint[0]},${v + o.tint[1]},${v - tw + o.tint[2]})`; g.fillRect(X, Y, w, hh);
      const gr = g.createLinearGradient(0, Y, 0, Y + hh); gr.addColorStop(0, 'rgba(255,255,255,.16)'); gr.addColorStop(.18, 'rgba(255,255,255,0)'); gr.addColorStop(.75, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.32)'); g.fillStyle = gr; g.fillRect(X, Y, w, hh);
      if (o.frost) { g.fillStyle = `rgba(232,238,246,${rand(.25, .55)})`; g.fillRect(X, Y, w, rand(1.5, 4)); }
      const c = rand(140, 220) | 0; h.fillStyle = `rgb(${c},${c},${c})`; h.fillRect(X, Y, w, hh);
      h.fillStyle = 'rgba(0,0,0,.35)'; h.fillRect(X, Y + hh - 3, w, 3); h.fillRect(X + w - 3, Y, 3, hh);
      if (Math.random() < o.chip) { g.fillStyle = 'rgba(20,22,25,.5)'; g.beginPath(); g.arc(X + rand(0, w), Y + rand(0, hh), rand(3, 9), 0, 6.28); g.fill(); }
    }
    x += bw;
  }
  speckle(g, W, H, W * H / 60, .06); speckle(g, W, H, W * H / 400, .12, 1);
  for (let i = 0; i < o.streaks; i++) { const x = Math.random() * W, y0 = Math.random() * H, gr = g.createLinearGradient(0, y0, 0, y0 + H * .5); gr.addColorStop(0, 'rgba(18,20,22,.32)'); gr.addColorStop(1, 'rgba(18,20,22,0)'); g.fillStyle = gr; g.fillRect(x, y0, rand(2, 9), H * .5); }
  for (let i = 0; i < o.cracks; i++) crack(g, Math.random() * W, Math.random() * H, 6, 14);
  return [canvasTexture(cC, true), canvasTexture(cH, false)];
}
const [stoneTex, stoneBump] = masonry(1024, 1024, { mortar: '#2b2e32', rowMin: 50, rowMax: 86, colMin: 90, colMax: 175, lo: 80, hi: 122, tint: [0, 2, 6], gap: 3, frost: true, chip: .25, streaks: 70, cracks: 40 });
stoneTex.repeat.set(24, 2.4); stoneBump.repeat.copy(stoneTex.repeat);
const [smallStone, smallStoneBump] = masonry(512, 512, { mortar: '#4a453f', rowMin: 26, rowMax: 44, colMin: 34, colMax: 74, lo: 105, hi: 150, tint: [8, 4, -4], gap: 2.5, frost: false, chip: .15, streaks: 18, cracks: 8 });

// fachadas: enxaimel, pedra e madeira — todas com base de pedra e sombra de contato (oclusão)
function facade(kind) {
  return tex(512, 512, (g, w, h) => {
    if (kind === 0) { g.fillStyle = '#cdbb9b'; g.fillRect(0, 0, w, h); speckle(g, w, h, 9000, .07); for (let i = 0; i < 25; i++) { g.fillStyle = `rgba(120,95,70,${rand(.04, .1)})`; g.beginPath(); g.arc(rand(0, w), rand(0, h), rand(10, 50), 0, 6.28); g.fill(); }
      g.fillStyle = '#3b2a1d'; const B = (x, y, ww, hh) => { g.fillRect(x, y, ww, hh); g.fillStyle = 'rgba(255,220,180,.08)'; g.fillRect(x, y, ww, 2); g.fillStyle = '#3b2a1d'; };
      B(0, 0, 12, h); B(w - 12, 0, 12, h); B(0, h * .48, w, 11); B(0, 0, w, 10); for (const x of [w * .33, w * .66]) B(x - 5, 0, 10, h);
      g.strokeStyle = '#3b2a1d'; g.lineWidth = 9; g.beginPath(); for (const [a, b, c, d] of [[12, h * .48, w * .33 - 5, 10], [w - 12, h * .48, w * .66 + 5, 10]]) { g.moveTo(a, b); g.lineTo(c, d); } g.stroke(); }
    else if (kind === 1) { g.drawImage(smallStone.image, 0, 0, w, h); g.fillStyle = 'rgba(60,50,40,.15)'; g.fillRect(0, 0, w, h); }
    else { g.fillStyle = '#5b4231'; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += rand(26, 38)) { const v = rand(-18, 18); g.fillStyle = `rgb(${90 + v},${66 + v},${48 + v})`; g.fillRect(x + 2, 0, rand(22, 34), h); g.fillStyle = 'rgba(20,12,8,.7)'; g.fillRect(x, 0, 2, h); }
      g.strokeStyle = 'rgba(30,18,10,.25)'; g.lineWidth = 1; for (let i = 0; i < 400; i++) { const x = rand(0, w), y = rand(0, h); g.beginPath(); g.moveTo(x, y); g.lineTo(x + rand(-2, 2), y + rand(20, 60)); g.stroke(); } }
    // base de pedra
    const by = h * .86; g.drawImage(smallStone.image, 0, 0, 512, 80, 0, by, w, h - by); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, by, w, 3);
    // oclusão: escurece no chão e sob o beiral
    let gr = g.createLinearGradient(0, h * .7, 0, h); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(10,12,18,.55)'); g.fillStyle = gr; g.fillRect(0, h * .7, w, h * .3);
    gr = g.createLinearGradient(0, 0, 0, h * .12); gr.addColorStop(0, 'rgba(10,10,14,.6)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h * .12);
    // neve acumulada no rodapé
    g.fillStyle = 'rgba(236,241,248,.95)'; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 16) g.lineTo(x, h - rand(8, 22)); g.lineTo(w, h); g.fill();
  });
}
const facadeTex = [facade(0), facade(1), facade(2)];
// telhado: neve acumulada no alto, telhas de ardósia aparecendo no beiral
const roofTex = tex(512, 256, (g, w, h) => {
  g.fillStyle = '#e9eef5'; g.fillRect(0, 0, w, h); speckle(g, w, h, 6000, .05);
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(170,185,205,${rand(.05, .12)})`; g.beginPath(); g.ellipse(rand(0, w), rand(0, h * .8), rand(20, 60), rand(4, 10), 0, 0, 6.28); g.fill(); }
  const ty = h * .8; for (let r = 0; r < 4; r++) for (let x = (r % 2) * 9; x < w; x += 18) { const v = rand(42, 62) | 0; g.fillStyle = `rgb(${v},${v + 4},${v + 10})`; g.fillRect(x, ty + r * 13, 16, 12); }
  g.fillStyle = '#e9eef5'; g.beginPath(); g.moveTo(0, ty - 2); for (let x = 0; x <= w; x += 12) g.lineTo(x, ty + rand(-2, 14)); g.lineTo(w, ty - 2); g.fill();
  g.fillStyle = '#1d1f24'; g.fillRect(0, h - 4, w, 4);
  for (let x = 4; x < w; x += rand(8, 20)) { g.fillStyle = 'rgba(225,238,250,.8)'; g.fillRect(x, h - 4, 2, rand(3, 10)); } // pingentes de gelo
});
// janela: caixilho de madeira, 4 vidros com luz quente interna
const windowTex = tex(64, 96, (g, w, h) => {
  g.fillStyle = '#2a1c12'; g.fillRect(0, 0, w, h);
  const gr = g.createRadialGradient(w / 2, h * .55, 4, w / 2, h * .55, h * .6); gr.addColorStop(0, '#fff1c8'); gr.addColorStop(.5, '#ffb45a'); gr.addColorStop(1, '#a04a14'); g.fillStyle = gr; g.fillRect(6, 6, w - 12, h - 12);
  g.fillStyle = '#2a1c12'; g.fillRect(w / 2 - 3, 0, 6, h); g.fillRect(0, h * .48, w, 6);
  g.fillStyle = 'rgba(60,30,10,.35)'; g.fillRect(8, 8, w - 16, 10);
});
const muscleTex = tex(1024, 1024, (g, w, h) => {
  g.fillStyle = '#6a1712'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) {
    const x = Math.random() * w; g.lineWidth = 1 + Math.random() * 4;
    g.strokeStyle = Math.random() < .5 ? `rgba(205,95,72,${.12 + Math.random() * .3})` : `rgba(30,4,3,${.22 + Math.random() * .4})`;
    g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + rand(-50, 50), h * .33, x + rand(-50, 50), h * .66, x + rand(-15, 15), h); g.stroke();
  }
  for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(255,190,170,${rand(.03, .08)})`; g.beginPath(); g.ellipse(rand(0, w), rand(0, h), rand(4, 10), rand(40, 120), 0, 0, 6.28); g.fill(); } // brilho úmido
});
const snowTex = tex(512, 512, (g, w, h) => {
  g.fillStyle = '#e3e9f0'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 90; i++) { const r = rand(20, 90), x = rand(0, w), y = rand(0, h); for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) { const gr = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r); gr.addColorStop(0, `rgba(${Math.random() < .5 ? '255,255,255' : '175,190,210'},${rand(.08, .2)})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x + dx - r, y + dy - r, r * 2, r * 2); } }
  speckle(g, w, h, 14000, .05);
});
snowTex.repeat.set(60, 60);
const roadTex = tex(512, 1024, (g, w, h) => {
  g.drawImage(smallStone.image, 0, 0, w, h / 2); g.drawImage(smallStone.image, 0, h / 2, w, h / 2); g.fillStyle = 'rgba(40,40,46,.25)'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(236,241,248,${rand(.5, .95)})`; g.beginPath(); g.ellipse(rand(0, w), rand(0, h), rand(15, 70), rand(20, 90), 0, 0, 6.28); g.fill(); } // neve irregular
  for (const x of [w * .3, w * .7]) { g.fillStyle = 'rgba(95,95,105,.35)'; g.fillRect(x - 14, 0, 28, h); } // marcas de rodas
});
roadTex.repeat.set(1, 6);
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

// ---------- luzes: ambiente frio, lua difusa, sombras suaves ----------
const hemi = new THREE.HemisphereLight('#9fb1cc', '#d9e0ea', 0.95); scene.add(hemi);
const moon = new THREE.DirectionalLight('#d3def0', 1.9);
moon.position.set(-90, 150, 70); moon.target.position.set(0, 0, -40);
moon.castShadow = true; moon.shadow.mapSize.set(MOBILE ? 1024 : 2048, MOBILE ? 1024 : 2048);
Object.assign(moon.shadow.camera, { left: -130, right: 130, top: 130, bottom: -130, near: 10, far: 450 });
moon.shadow.bias = -0.0005; moon.shadow.normalBias = 0.4; moon.shadow.radius = MOBILE ? 3 : 5; moon.shadow.blurSamples = MOBILE ? 8 : 16;
scene.add(moon, moon.target);
const titanRim = new THREE.DirectionalLight('#ffd9b8', 0.0); titanRim.position.set(40, 160, -400); titanRim.target.position.set(0, 90, -165); scene.add(titanRim, titanRim.target); // contraluz do Titã (cresce no final)

// ---------- chão e rua ----------
const ground = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), new THREE.MeshStandardMaterial({ map: snowTex, bumpMap: snowTex, bumpScale: .6, color: '#f1f4f8', roughness: .92 }));
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
const road = new THREE.Mesh(new THREE.PlaneGeometry(13, 190), new THREE.MeshStandardMaterial({ map: roadTex, bumpMap: roadTex, bumpScale: .8, roughness: .85 }));
road.rotation.x = -Math.PI / 2; road.position.set(0, 0.04, -20); road.receiveShadow = true; scene.add(road);

// ---------- muralha (arco gigante) ----------
const R = 300, WH = 64, CZ = 180, TH = 2.5, A0 = Math.PI - TH / 2;
const h2 = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const wallMat = new THREE.MeshStandardMaterial({ map: stoneTex, bumpMap: stoneBump, bumpScale: 3, roughness: .93, side: THREE.BackSide, color: '#c3c7cd', vertexColors: true });
{ // relevo irregular por bloco + variação de sujeira em grande escala (quebra a repetição)
  const geo = new THREE.CylinderGeometry(R, R, WH, 300, 40, true, A0, TH), p = geo.attributes.position, col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i) + WH / 2, z = p.getZ(i), a = Math.atan2(x, z), s = a * R;
    const blk = h2(Math.floor(s / 7), Math.floor(y / 4.3)), big = Math.sin(s * .021) * .5 + Math.sin(s * .057 + 1.3) * .3 + Math.sin(y * .09 + s * .01) * .2;
    const rr = R - (blk - .5) * .7 - big * .6 - (y < 1 ? 0 : 0); p.setX(i, Math.sin(a) * rr); p.setZ(i, Math.cos(a) * rr);
    let c = .86 + big * .1 + (blk - .5) * .06; c *= .62 + .38 * Math.min(1, y / 22); c *= y > WH - 3 ? 1.08 : 1; // base mais escura (umidade/fuligem)
    col.set([c * .98, c, c * 1.03], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.computeVertexNormals();
  const wall = new THREE.Mesh(geo, wallMat); wall.position.set(0, WH / 2, CZ); wall.receiveShadow = true; scene.add(wall);
}
const ring = (r, h, y, mat, rb = r) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, rb, h, 240, 1, true, A0, TH), mat); m.position.set(0, y, CZ); scene.add(m); return m; };
const snowMat = new THREE.MeshStandardMaterial({ map: snowTex, color: '#f4f7fb', roughness: .95, side: THREE.BackSide });
const ledgeMat = new THREE.MeshStandardMaterial({ map: stoneTex, color: '#8a9098', roughness: 1, side: THREE.BackSide });
ring(R - 1.6, 2.6, WH - 6, ledgeMat); ring(R - 1.3, .6, WH - 4.6, snowMat, R - 1.9); // cornija alta com neve
ring(R - 1.5, 2.2, WH * .38, ledgeMat); ring(R - 1.2, .5, WH * .38 + 1.3, snowMat, R - 1.8); // cornija baixa
ring(R - 1.2, 1.6, WH + .2, snowMat);
ring(R - 1.5, 7, 3.2, snowMat, R - 10); // neve acumulada na base
{ // pilastras + ameias com neve no topo (instanciadas)
  const o = new THREE.Object3D(), pm = new THREE.MeshStandardMaterial({ map: smallStone, bumpMap: smallStoneBump, bumpScale: 2, color: '#a7adb5', roughness: 1 });
  const n = 34, pil = new THREE.InstancedMesh(new THREE.BoxGeometry(5, WH, 3.4), pm, n);
  for (let i = 0; i < n; i++) { const a = A0 + (i + .5) * TH / n; o.position.set(Math.sin(a) * (R - 1.6), WH / 2, CZ + Math.cos(a) * (R - 1.6)); o.rotation.y = a; o.updateMatrix(); pil.setMatrixAt(i, o.matrix); }
  pil.receiveShadow = true; scene.add(pil);
  const m = Math.round(TH * R / 6.5), mer = new THREE.InstancedMesh(new THREE.BoxGeometry(3.4, 2.8, 2.6), pm, m), cap = new THREE.InstancedMesh(new THREE.BoxGeometry(3.6, .6, 2.8), snowMat.clone(), m);
  cap.material.side = THREE.FrontSide;
  for (let i = 0; i < m; i++) { const a = A0 + (i + .5) * TH / m; o.rotation.y = a; o.position.set(Math.sin(a) * (R - 1.2), WH + 1.6, CZ + Math.cos(a) * (R - 1.2)); o.updateMatrix(); mer.setMatrixAt(i, o.matrix); o.position.y = WH + 3.2; o.updateMatrix(); cap.setMatrixAt(i, o.matrix); }
  scene.add(mer, cap);
}
{ // portão de Shiganshina: arco com aduelas
  const sh = new THREE.Shape(); sh.moveTo(-10, 0); sh.lineTo(-10, 16); sh.absarc(0, 16, 10, Math.PI, 0, true); sh.lineTo(10, 0); sh.lineTo(-10, 0);
  const gate = new THREE.Mesh(new THREE.ShapeGeometry(sh, 24), new THREE.MeshStandardMaterial({ color: '#121418', roughness: 1 }));
  gate.position.set(0, 0, -119.2); scene.add(gate);
  const fr = new THREE.Shape(); fr.moveTo(-13.5, 0); fr.lineTo(-13.5, 16); fr.absarc(0, 16, 13.5, Math.PI, 0, true); fr.lineTo(13.5, 0); fr.lineTo(10, 0); fr.lineTo(10, 16); fr.absarc(0, 16, 10, 0, Math.PI, false); fr.lineTo(-10, 0);
  const frame = new THREE.Mesh(new THREE.ExtrudeGeometry(fr, { depth: 1.5, bevelEnabled: false, curveSegments: 24 }), new THREE.MeshStandardMaterial({ map: smallStone, bumpMap: smallStoneBump, bumpScale: 2, color: '#9aa0a8', roughness: 1 }));
  frame.material.map = smallStone.clone(); frame.material.map.repeat.set(.08, .08); frame.material.map.needsUpdate = true;
  frame.position.set(0, 0, -120); scene.add(frame);
}

// ---------- casas medievais: 3 estilos, telhados nevados, chaminés, janelas acesas ----------
const glowPts = []; // [x,y,z,r,g,b,size,phase]
const lot = [], chimTops = [];
{
  const box = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0);
  const roofG = new THREE.ConeGeometry(.74, 1, 4, 1).rotateY(Math.PI / 4).translate(0, .5, 0);
  for (let z = 52; z > -100; z -= rand(13, 17)) for (const side of [-1, 1]) for (let k = 0; k < 7; k++) {
    const x = side * (12 + k * rand(12, 15) + rand(0, 3)); if (Math.abs(x) > 110 || Math.random() < .12) continue;
    lot.push({ x, z: z + rand(-3, 3), w: rand(7, 11), d: rand(7, 10), h: rand(6, 14), ry: rand(-.08, .08), type: Math.random() < .5 ? 0 : Math.random() < .55 ? 1 : 2, rh: rand(4, 8), side });
  }
  const N = Math.round(lot.length * (MOBILE ? .75 : 1)); lot.length = N;
  const o = new THREE.Object3D();
  [0, 1, 2].forEach(t => {
    const L = lot.filter(b => b.type === t), m = new THREE.InstancedMesh(box, new THREE.MeshStandardMaterial({ map: facadeTex[t], roughness: .92 }), L.length);
    L.forEach((b, i) => { o.position.set(b.x, 0, b.z); o.rotation.set(0, b.ry, 0); o.scale.set(b.w, b.h, b.d); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
    m.castShadow = m.receiveShadow = true; scene.add(m);
  });
  // dois tipos de telhado: quatro águas e duas águas (empena com fachada)
  const gableG = new THREE.BufferGeometry();
  gableG.setAttribute('position', new THREE.Float32BufferAttribute([-.5, 0, .5, .5, 0, .5, .5, 1, 0, -.5, 0, .5, .5, 1, 0, -.5, 1, 0, .5, 0, -.5, -.5, 0, -.5, -.5, 1, 0, .5, 0, -.5, -.5, 1, 0, .5, 1, 0, -.5, 0, -.5, -.5, 0, .5, -.5, 1, 0, .5, 0, .5, .5, 0, -.5, .5, 1, 0], 3));
  gableG.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1, .1, .55, .9, .55, .5, .95, .1, .55, .9, .55, .5, .95], 2));
  gableG.addGroup(0, 12, 0); gableG.addGroup(12, 6, 1); gableG.computeVertexNormals();
  const roofMat = new THREE.MeshStandardMaterial({ map: roofTex, roughness: .9 });
  const roofs = new THREE.InstancedMesh(roofG, roofMat, N), gables = new THREE.InstancedMesh(gableG, [roofMat, new THREE.MeshStandardMaterial({ map: facadeTex[0], roughness: .92 })], N); let ri = 0, gi = 0;
  const chim = new THREE.InstancedMesh(box, new THREE.MeshStandardMaterial({ map: smallStone, roughness: 1, color: '#9b9690' }), N);
  const wins = [], spill = []; let c = 0;
  lot.forEach((b, i) => {
    o.position.set(b.x, b.h, b.z); o.rotation.set(0, b.ry, 0);
    if (Math.random() < .55) { o.scale.set(b.w * 1.1, b.rh * .85, b.d * 1.18); o.updateMatrix(); gables.setMatrixAt(gi++, o.matrix); }
    else { o.scale.set(b.w * 1.06, b.rh, b.d * 1.06); o.updateMatrix(); roofs.setMatrixAt(ri++, o.matrix); }
    if (Math.random() < .6) { const cx = b.x + rand(-b.w, b.w) * .22, cz = b.z + rand(-b.d, b.d) * .2, top = b.h + b.rh * .55 + 1.6; o.position.set(cx, b.h + b.rh * .2, cz); o.scale.set(1.3, top - (b.h + b.rh * .2), 1.3); o.updateMatrix(); chim.setMatrixAt(c++, o.matrix); chimTops.push([cx, top, cz]); }
    const cols = b.w > 9 ? 3 : 2, rows = b.h > 11 ? 3 : b.h > 8 ? 2 : 1;
    for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
      if (Math.random() < .28) continue;
      const wx = b.x + (k - (cols - 1) / 2) * (b.w / cols), wy = 2.4 + r * 3.9, wz = b.z + b.d / 2 + .06;
      wins.push([wx, wy, wz, 0]); glowPts.push([wx, wy, wz + .6, 1, .62, .28, rand(4, 6.5), Math.random() * 6.28]); if (r === 0) spill.push([wx, wz + 2.4]);
    }
    if (Math.abs(b.x) < 32 && Math.random() < .7) { const wx = b.x - b.side * (b.w / 2 + .06), wz = b.z + rand(-b.d, b.d) * .2; wins.push([wx, 2.4, wz, -b.side * Math.PI / 2]); glowPts.push([wx - b.side * .6, 2.4, wz, 1, .62, .28, 5, Math.random() * 6.28]); spill.push([wx - b.side * 2.4, wz]); }
  });
  chim.count = c; chim.castShadow = true;
  roofs.count = ri; gables.count = gi; roofs.castShadow = roofs.receiveShadow = gables.castShadow = gables.receiveShadow = true;
  const wMat = new THREE.MeshBasicMaterial({ map: windowTex }); wMat.color.setRGB(3.6, 2.8, 2.2); // HDR: alimenta o bloom
  const wm = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.5, 2.1), wMat, wins.length), tint = new THREE.Color();
  wins.forEach((p, i) => { o.position.set(p[0], p[1], p[2]); o.rotation.set(0, p[3], 0); o.scale.set(1, 1, 1); o.updateMatrix(); wm.setMatrixAt(i, o.matrix); wm.setColorAt(i, tint.setScalar(rand(.45, 1.15))); });
  // luz das janelas derramada na neve (iluminação indireta barata)
  const spillTex = tex(64, 64, g => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,.9)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
  const sm = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: spillTex, color: '#ff8c3a', transparent: true, opacity: .32, blending: THREE.AdditiveBlending, depthWrite: false }), spill.length);
  spill.forEach(([x, z], i) => { o.position.set(x, .08, z); o.rotation.set(0, 0, 0); o.scale.set(6, 1, 5); o.updateMatrix(); sm.setMatrixAt(i, o.matrix); });
  scene.add(roofs, gables, chim, wm, sm);
}
// pinheiros nevados
{
  const n = Math.round(70 * Q), cone = new THREE.ConeGeometry(1, 1, 7).translate(0, .5, 0);
  const green = new THREE.InstancedMesh(cone, new THREE.MeshStandardMaterial({ color: '#1d3326', roughness: 1 }), n * 2);
  const white = new THREE.InstancedMesh(cone, new THREE.MeshStandardMaterial({ map: snowTex, color: '#f2f5f9', roughness: .95 }), n * 2);
  const o = new THREE.Object3D(); let j = 0;
  for (let i = 0; i < n; i++) {
    const x = (Math.random() < .5 ? -1 : 1) * rand(10, 130), z = rand(-112, 70), s = rand(.8, 1.6);
    if (lot.some(b => Math.abs(b.x - x) < b.w * .8 && Math.abs(b.z - z) < b.d * .8) || Math.abs(x) < 9) continue;
    for (const [y, r, h] of [[0, 3.2, 7], [4, 2.3, 6]]) { o.position.set(x, y * s, z); o.scale.set(r * s, h * s, r * s); o.updateMatrix(); green.setMatrixAt(j, o.matrix); o.position.y = (y + h * .42) * s; o.scale.set(r * .62 * s, h * .6 * s, r * .62 * s); o.updateMatrix(); white.setMatrixAt(j++, o.matrix); }
  }
  green.count = white.count = j; green.castShadow = true; scene.add(green, white);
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
        vA=sin(life*3.14159)*.13*uSteam; }`,
    fragmentShader: `uniform sampler2D uMap; uniform float uRed; varying float vA; void main(){ vec3 c=mix(vec3(.82,.84,.88),vec3(1.,.55,.35),uRed*.6); gl_FragColor=vec4(c,texture2D(uMap,gl_PointCoord).a*vA); }`,
  }));
  steam.frustumCulled = false; titan.add(steam);
}

// ---------- névoa volumétrica e raios de luz ----------
const billboards = [];
for (let i = 0; i < (MOBILE ? 4 : 7); i++) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(420, 70), new THREE.MeshBasicMaterial({ map: mistTex.clone(), transparent: true, opacity: rand(.16, .3), depthWrite: false, color: '#c9d2dd' }));
  m.material.map.needsUpdate = true; m.position.set(rand(-40, 40), rand(4, 16), 45 - i * 26); m.userData.speed = rand(.002, .006) * (i % 2 ? 1 : -1);
  scene.add(m); billboards.push(m);
}
const shafts = [];
for (let i = 0; i < 5; i++) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(rand(30, 55), 260), new THREE.MeshBasicMaterial({ map: shaftTex, transparent: true, opacity: rand(.05, .09), depthWrite: false, blending: THREE.AdditiveBlending, color: '#dbe6ff', fog: false }));
  m.position.set(rand(-150, 150), 110, rand(-140, -60)); m.userData.tilt = rand(-.35, -.15); scene.add(m); shafts.push(m);
}

// ---------- neve em quatro profundidades, com rajadas de vento ----------
U.uWindOff = { value: 0 }; U.uGust = { value: 0 }; U.uEmber = { value: 0 };
function snowLayer(count, box, size, speed, opacity, maxPx = 64, soft = .1) {
  const pos = new Float32Array(count * 3), rnd = new Float32Array(count);
  for (let i = 0; i < count; i++) { pos.set([Math.random() * box, Math.random() * box, Math.random() * box], i * 3); rnd[i] = Math.random(); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aR', new THREE.BufferAttribute(rnd, 1));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uTime: U.uTime, uCam: U.uCam, uPR: U.uPR, uWindOff: U.uWindOff, uGust: U.uGust, uBox: { value: box }, uSize: { value: size }, uSpeed: { value: speed }, uOp: { value: opacity }, uMax: { value: maxPx }, uSoft: { value: soft } },
    vertexShader: `attribute float aR; uniform float uTime,uPR,uBox,uSize,uSpeed,uOp,uWindOff,uGust,uMax; uniform vec3 uCam; varying float vA;
      void main(){ vec3 p=position; float sp=uSpeed*(.65+.7*aR);
        p.y-=uTime*sp; p.x+=uWindOff*(.6+.8*aR)*uSpeed*.35+sin(uTime*(.5+aR*.6)+aR*40.)*(1.+uGust); p.z+=cos(uTime*.45+aR*30.)*.9+uGust*sin(uTime*.9+aR*11.);
        vec3 rel=mod(p-uCam+uBox*.5,uBox)-uBox*.5; vec4 mv=viewMatrix*vec4(uCam+rel,1.);
        gl_Position=projectionMatrix*mv; float d=-mv.z;
        gl_PointSize=clamp(uSize*uPR*(.55+.9*aR*aR)*60./max(d,.1),0.,uMax*uPR);
        vA=uOp*(.55+.45*aR)*smoothstep(.8,4.,d)*(1.-smoothstep(uBox*.3,uBox*.5,length(rel))); }`,
    fragmentShader: `uniform float uSoft; varying float vA; void main(){ float r=length(gl_PointCoord-.5); gl_FragColor=vec4(vec3(.93,.96,1.),vA*smoothstep(.5,uSoft,r)); }`,
  });
  const p = new THREE.Points(g, m); p.frustumCulled = false; scene.add(p);
}
snowLayer(Math.round(90 * Q), 14, 7, 1.6, .22, 150, 0.); // flocos desfocados colados à câmera
snowLayer(Math.round(1300 * Q), 40, 1.6, 3.2, .9);
snowLayer(Math.round(3300 * Q), 120, 2.2, 5, .75);
snowLayer(Math.round(4200 * Q), 340, 3.4, 7, .55);

// partículas que sobem: fumaça das chaminés e brasas do encerramento
function risers(list, o) {
  const n = list.length, pos = new Float32Array(n * 3), rnd = new Float32Array(n); list.forEach((p, i) => { pos.set(p, i * 3); rnd[i] = Math.random(); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aR', new THREE.BufferAttribute(rnd, 1));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: o.add ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: { uTime: U.uTime, uPR: U.uPR, uMap: { value: dotTex }, uWindOff: U.uWindOff, uGain: o.gain || { value: 1 }, uCol: { value: new THREE.Color(...o.col) } },
    vertexShader: `attribute float aR; uniform float uTime,uPR,uWindOff,uGain; varying float vA;
      void main(){ float life=fract(uTime*${o.rate.toFixed(3)}*(.7+.6*aR)+aR); vec3 p=position;
        p.y+=life*${o.rise.toFixed(1)}; p.x+=life*life*${o.drift.toFixed(1)}+sin(uTime*.8+aR*20.)*${o.wob.toFixed(1)}*life; p.z+=cos(uTime*.6+aR*9.)*${o.wob.toFixed(1)}*life;
        vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv;
        gl_PointSize=min((${o.s0.toFixed(1)}+life*${o.s1.toFixed(1)})*uPR*300./-mv.z, 300.);
        vA=sin(life*3.14159)*uGain*${o.a.toFixed(2)}; }`,
    fragmentShader: `uniform sampler2D uMap; uniform vec3 uCol; varying float vA; void main(){ gl_FragColor=vec4(uCol,texture2D(uMap,gl_PointCoord).a*vA); }`,
  });
  const p = new THREE.Points(g, m); p.frustumCulled = false; return p;
}
{ const L = []; chimTops.forEach(c => { for (let i = 0; i < (MOBILE ? 3 : 6); i++) L.push(c); }); scene.add(risers(L, { rate: .09, rise: 16, drift: 7, wob: 1.2, s0: 2.5, s1: 9, a: .28, col: [.78, .8, .84] })); }
{ const L = []; for (let i = 0; i < (MOBILE ? 140 : 320); i++) L.push([rand(-150, 150), rand(0, 40), rand(-150, 30)]); scene.add(risers(L, { rate: .12, rise: 60, drift: 25, wob: 3, s0: .5, s1: .4, a: 1, col: [1, .5, .18], add: true, gain: U.uEmber })); }
// névoa alta entre a muralha e o Titã: dissolve o corpo na distância
for (let i = 0; i < 3; i++) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(520, 60), new THREE.MeshBasicMaterial({ map: mistTex.clone(), transparent: true, opacity: .2, depthWrite: false, color: '#b9c3cf' }));
  m.material.map.needsUpdate = true; m.position.set(0, 58 + i * 7, -138 - i * 8); m.userData.speed = .003 * (i % 2 ? 1 : -1); scene.add(m); billboards.push(m);
}

// ---------- câmera ----------
const cam = { x: -10, y: 26, z: 95, tx: 0, ty: 26, tz: -120, fov: 50, shake: 0, roll: 0 };
const look = new THREE.Vector3();
function resize(first) {
  const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  if (!first) postResize();
}
addEventListener('resize', () => resize()); resize(true);

// ---------- pós-processamento: MSAA, bloom discreto, profundidade de campo, color grading, vinheta e grão ----------
const HQ = !MOBILE; let bloomHalf = false;
const sceneRT = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, samples: HQ ? 4 : 0, depthTexture: new THREE.DepthTexture(2, 2) });
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .3, .5, 1.7);
const postMat = new THREE.ShaderMaterial({
  defines: HQ ? { DOF: 1 } : {}, depthTest: false, depthWrite: false,
  uniforms: { tCol: { value: sceneRT.texture }, tDep: { value: sceneRT.depthTexture }, uNear: { value: camera.near }, uFar: { value: camera.far }, uFocus: { value: 200 }, uAp: { value: 16 }, uRes: { value: new THREE.Vector2(2, 2) }, uTime: U.uTime, uExp: { value: .95 }, uGrain: { value: .035 }, uWarm: U.uRed },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`,
  fragmentShader: `#include <packing>
    uniform sampler2D tCol,tDep; uniform float uNear,uFar,uFocus,uAp,uTime,uExp,uGrain,uWarm; uniform vec2 uRes; varying vec2 vUv;
    float vz(vec2 uv){ return -perspectiveDepthToViewZ(texture2D(tDep,uv).x,uNear,uFar); }
    vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
    vec3 toSRGB(vec3 c){ return mix(c*12.92, 1.055*pow(c,vec3(1./2.4))-.055, step(.0031308,c)); }
    void main(){
      vec3 col=texture2D(tCol,vUv).rgb;
      #ifdef DOF
      float r=clamp(abs(1./uFocus-1./vz(vUv))*uAp,0.,1.)*4.;
      if(r>.6){ vec3 acc=col; for(int i=0;i<12;i++){ float a=float(i)*2.39996, rr=sqrt((float(i)+.5)/12.)*r; acc+=texture2D(tCol,vUv+vec2(cos(a),sin(a))*rr/uRes).rgb; } col=acc/13.; }
      #endif
      col*=uExp;
      float l=dot(col,vec3(.2126,.7152,.0722));
      col=mix(vec3(l),col,.86);                                        // dessaturação leve
      col*=mix(vec3(.90,.96,1.08),vec3(1.04,1.,.95),smoothstep(.02,.7,l)); // sombras frias, altas quentes
      col=mix(col,col*vec3(1.08,.97,.9),uWarm*.5);
      col=toSRGB(aces(col));
      col=(col-.5)*1.05+.5;                                            // contraste
      vec2 q=vUv-.5; col*=1.-dot(q,q)*.6;
      col+=(fract(sin(dot(vUv*uRes+fract(uTime)*97.,vec2(12.9898,78.233)))*43758.5453)-.5)*uGrain;
      gl_FragColor=vec4(col,1.);
    }`,
});
const postScene = new THREE.Scene(), postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postMat));
function postResize() {
  const w = Math.round(innerWidth * pr), h = Math.round(innerHeight * pr);
  sceneRT.setSize(w, h); postMat.uniforms.uRes.value.set(w, h); bloom.setSize(HQ && !bloomHalf ? w : w / 2, HQ && !bloomHalf ? h : h / 2);
}
const focusV = new THREE.Vector3();
let level = 0, acc = 0, accN = 0;
const setPR = v => { pr = v; renderer.setPixelRatio(pr); U.uPR.value = pr; resize(); };
const LADDER = [
  () => { if (pr > 1.25) setPR(1.25); },                                          // 1) resolução
  () => { delete postMat.defines.DOF; postMat.needsUpdate = true; },               // 2) sem profundidade de campo
  () => { sceneRT.samples = 0; sceneRT.dispose(); },                               // 3) sem MSAA
  () => { bloomHalf = true; postResize(); moon.shadow.radius = 2; },               // 4) bloom em meia resolução
  () => setPR(Math.max(.75, pr - .25)),                                            // 5) resolução abaixo do nativo
];
window.__q = { LADDER, get level() { return level; } };
function renderFrame(dt) {
  postMat.uniforms.uFocus.value = Math.max(40, focusV.set(cam.tx, cam.ty, cam.tz).distanceTo(camera.position) * .85);
  renderer.setRenderTarget(sceneRT); renderer.render(scene, camera);
  bloom.render(renderer, null, sceneRT, dt, false);
  renderer.setRenderTarget(null); renderer.render(postScene, postCam);
}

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
  const gust = .5 + .5 * Math.sin(t * .13) * Math.sin(t * .041 + 1); U.uGust.value = gust * 1.6; U.uWindOff.value += dt * (1 + gust * 2.2);
  billboards.forEach(b => { b.lookAt(camera.position.x, b.position.y, camera.position.z); b.material.map.offset.x += b.userData.speed * dt * 10; });
  shafts.forEach(s => { s.lookAt(camera.position.x, s.position.y, camera.position.z); s.rotation.z = s.userData.tilt; });
  lamps.forEach((L, i) => L.intensity = 55 + 10 * Math.sin(t * 9 + i * 2) * Math.sin(t * 3.7 + i));
  if (tl) { const tt = tl.time(), on = tt >= K.HIT; if (on && !sasOn) cam.shake = 1.4; sasOn = on; sound.sync(tt, !tl.paused(), K); updateUI(tt); }
  if (sasOn) { const lv = sound.level(); sasEl.style.transform = `scale(${1 + lv * .09})`; cam.shake = Math.max(cam.shake * .94, lv * 1.4); }
  renderFrame(dt);
  // qualidade adaptativa
  // qualidade adaptativa: mede a média a cada ~2s e desce um degrau se ficar abaixo de ~45 fps
  if (++frames > 60) { acc += dt; accN++; if (accN >= 90) { const avg = acc / accN; acc = accN = 0; if (avg > 1 / 45 && level < LADDER.length) LADDER[level++](); } }
}
postResize();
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
    .to(titanRim, { intensity: 2.2, duration: HIT - C, ease: 'power2.in' }, C)
    .to(cam, { shake: .5, duration: HIT - C, ease: 'power3.in' }, C)
    .to('#bars i', { height: '0vh', duration: .4, ease: 'power3.in' }, HIT - .4)
    // 4) SASAGEYO — texto e áudio disparados no mesmo instante
    .set('#sasageyo', { visibility: 'visible' }, HIT)
    .fromTo('#flash', { opacity: 1 }, { opacity: 0, duration: 1.6, ease: 'power2.out', immediateRender: false }, HIT)
    .fromTo('#burst', { opacity: 1 }, { opacity: .55, duration: 3, immediateRender: false }, HIT)
    .fromTo('#sasageyo h2', { scale: 2.4, opacity: 0, letterSpacing: '.5em', filter: 'blur(18px)' }, { scale: 1, opacity: 1, letterSpacing: '.04em', filter: 'blur(0px)', duration: .55, ease: 'expo.out', immediateRender: false }, HIT)
    .fromTo('#shock', { scale: .2, opacity: .9 }, { scale: 3.2, opacity: 0, duration: 1.4, ease: 'power2.out', immediateRender: false }, HIT)
    .fromTo('#sasageyo h2', { '--sx': '130%' }, { '--sx': '-30%', duration: 1.6, ease: 'power2.inOut', immediateRender: false }, HIT + .35)
    .fromTo('#sasageyo h2', { '--sx': '130%' }, { '--sx': '-30%', duration: 2.2, ease: 'power1.inOut', immediateRender: false }, HIT + 11)
    .fromTo(U.uEmber, { value: 0 }, { value: 1, duration: 1.5, immediateRender: false }, HIT)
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
if (params.has('seek')) { begin(false); gsap.killTweensOf('#intro, #black'); $('#intro').remove(); gsap.set('#black', { opacity: 0 }); tl.seek(+params.get('seek'), false); }
