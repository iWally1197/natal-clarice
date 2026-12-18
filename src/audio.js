// Trilha sintetizada (Web Audio) + efeitos sincronizados + áudio do SASAGEYO.
// Se existir assets/audio/trilha.mp3, ela substitui a trilha sintetizada automaticamente.
const NOTE = n => 440 * Math.pow(2, (n - 69) / 12);
const CHORDS = [ // Dm  Bb  F  C  (i VI III VII)
  [50, 53, 57, 62], [46, 50, 53, 58], [41, 53, 57, 60], [48, 52, 55, 60],
];

export class Sound {
  constructor() {
    this.ctx = null; this.enabled = false; this.sasBuf = null; this.started = false;
  }
  init() {
    if (this.ctx) return this.ctx.resume();
    const ctx = this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    this.master = ctx.createGain(); this.master.gain.value = 0;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
    this.master.connect(comp).connect(ctx.destination);
    this.music = ctx.createGain(); this.music.gain.value = 0.0;
    this.tone = ctx.createBiquadFilter(); this.tone.type = 'lowpass'; this.tone.frequency.value = 900;
    this.music.connect(this.tone).connect(this.master);
    this.sfx = ctx.createGain(); this.sfx.gain.value = 0.9; this.sfx.connect(this.master);
    this.sas = ctx.createGain(); this.sas.gain.value = 1.0; this.sas.connect(this.master);
    this.analyser = ctx.createAnalyser(); this.analyser.fftSize = 512; this.sas.connect(this.analyser);
    this.adata = new Uint8Array(this.analyser.fftSize);
    this.noise = (() => { const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; })();
    this.load();
    return ctx.resume();
  }
  async load() {
    const ctx = this.ctx;
    try {
      const r = await fetch('assets/audio/sasageyo.mp3');
      this.sasBuf = await ctx.decodeAudioData(await r.arrayBuffer());
    } catch (e) { this.sasEl = new Audio('assets/audio/sasageyo.mp3'); this.sasEl.preload = 'auto'; }
    try {
      const r = await fetch('assets/audio/trilha.mp3', { method: 'HEAD' });
      if (r.ok) { const el = new Audio('assets/audio/trilha.mp3'); el.loop = true; el.crossOrigin = 'anonymous'; ctx.createMediaElementSource(el).connect(this.music); this.trackEl = el; if (this.started) el.play(); }
    } catch (e) {}
  }
  setEnabled(on) {
    this.enabled = on; if (!this.ctx) return;
    const t = this.ctx.currentTime; this.master.gain.cancelScheduledValues(t);
    this.master.gain.setTargetAtTime(on ? 1 : 0, t, 0.25);
    if (this.sasEl) this.sasEl.muted = !on;
  }
  start() {
    if (this.started || !this.ctx) return; this.started = true;
    this.wind();
    if (this.trackEl) { this.trackEl.play(); return; }
    this.next = this.ctx.currentTime + 0.1; this.bar = 0;
    this.timer = setInterval(() => this.schedule(), 200);
  }
  schedule() { // agenda compassos de 4s com antecedência
    const ctx = this.ctx;
    while (this.next < ctx.currentTime + 1.2) {
      const ch = CHORDS[this.bar % 4], t = this.next, L = 4;
      ch.forEach((n, i) => this.pad(NOTE(n), t, L + 1.6, i));
      this.osc('sine', NOTE(ch[0] - 12), t, L + 1, 0.10, 1.2, 1.5);
      const arp = [ch[1] + 12, ch[2] + 12, ch[3] + 12, ch[2] + 24, ch[3] + 12, ch[2] + 12, ch[1] + 24, ch[3] + 12];
      arp.forEach((n, i) => { if (Math.random() < 0.82) this.bell(NOTE(n), t + i * 0.5, 0.045); });
      this.next += L; this.bar++;
    }
  }
  osc(type, f, t, dur, peak, att, rel, dest = this.music, detune = 0) {
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.value = f; o.detune.value = detune;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + att);
    g.gain.setValueAtTime(peak, t + Math.max(att, dur - rel)); g.gain.linearRampToValueAtTime(0, t + dur);
    o.connect(g).connect(dest); o.start(t); o.stop(t + dur + 0.05);
  }
  pad(f, t, dur) { this.osc('sawtooth', f, t, dur, 0.022, 1.4, 1.6, this.music, -7); this.osc('sawtooth', f, t, dur, 0.022, 1.4, 1.6, this.music, 7); }
  bell(f, t, v, dest = this.music) { // sino/celesta natalino
    [[1, 1], [2.76, 0.35], [5.4, 0.12]].forEach(([r, a]) => {
      const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.frequency.value = f * r;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * a, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.6 / r);
      o.connect(g).connect(dest); o.start(t); o.stop(t + 2.8);
    });
  }
  wind() {
    const ctx = this.ctx, s = ctx.createBufferSource(); s.buffer = this.noise; s.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 380; f.Q.value = 0.6;
    const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 0.07; lg.gain.value = 220; lfo.connect(lg).connect(f.frequency); lfo.start();
    const g = ctx.createGain(); g.gain.value = 0.07; this.windGain = g;
    s.connect(f).connect(g).connect(this.master); s.start();
  }
  // aplica o estado do áudio para o instante t da animação (funciona ao avançar/voltar)
  sync(t, playing, K) {
    if (!this.ctx || !this.started) return;
    const now = this.ctx.currentTime;
    let lv = .55, f = 900;
    if (t >= K.F) lv = .3;
    if (t >= K.P) lv = .12;
    if (t >= K.C) { const p = Math.min(1, (t - K.C) / (K.HIT - K.C)); lv = .12 + .88 * p * p; f = 900 * Math.pow(5200 / 900, p); }
    if (t >= K.HIT) { lv = .28; f = 1500; }
    if (t < 3) lv *= t / 3;
    this.music.gain.setTargetAtTime(playing ? lv : 0, now, .15);
    this.tone.frequency.setTargetAtTime(f, now, .15);
    if (this.windGain) this.windGain.gain.setTargetAtTime(playing ? (t >= K.HIT ? .03 : .07) : 0, now, .3);
    const off = t - K.HIT, dur = this.sasBuf ? this.sasBuf.duration : 24;
    const want = playing && this.enabled && off >= 0 && off < dur - .05;
    if (!want) { this.stopSas(); return; }
    const pos = this.sasSrc ? now - this.sasT0 : -99;
    if (Math.abs(pos - off) > .25) this.playSas(off);
  }
  playSas(off) {
    this.stopSas();
    if (this.sasBuf) { const s = this.ctx.createBufferSource(); s.buffer = this.sasBuf; s.connect(this.sas); s.start(this.ctx.currentTime, off); this.sasSrc = s; this.sasT0 = this.ctx.currentTime - off; }
    else if (this.sasEl) { this.sasEl.currentTime = off; this.sasEl.play(); this.sasSrc = this.sasEl; this.sasT0 = this.ctx.currentTime - off; }
  }
  stopSas() {
    if (!this.sasSrc) return;
    try { this.sasSrc.stop ? this.sasSrc.stop() : this.sasSrc.pause(); } catch (e) {}
    this.sasSrc = null;
  }
  level() { // amplitude atual do áudio Sasageyo (0..1)
    if (!this.analyser || !this.enabled) return 0;
    this.analyser.getByteTimeDomainData(this.adata); let s = 0;
    for (let i = 0; i < this.adata.length; i++) { const v = (this.adata[i] - 128) / 128; s += v * v; }
    return Math.min(1, Math.sqrt(s / this.adata.length) * 3.2);
  }
}
