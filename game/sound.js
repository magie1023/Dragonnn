// 全部用 WebAudio 合成，沒有外部音檔
const Snd = {
  ac: null, out: null, noise: null, next: 0, step: 0, music: false,
  // iPhone 的 Safari 離開再回來後，舊的音訊常常救不回來（resume 沒反應，或顯示播放中卻沒聲音），所以離開時直接關掉，回來點第一下再開新的
  shut() { const ac = this.ac; if (!ac) return; this.ac = this.out = this.bus = null; this.on = this.bad = false; this.next = 0; this.last = {}; ac.onstatechange = null; try { ac.close()?.catch(() => {}); } catch {} },
  bad: false, seen: 0, check: 0,
  init() { // 每次點擊都會呼叫；一定要在點擊當下執行，手機才准出聲
    if (this.ac && (this.bad || this.ac.state === 'interrupted' || this.ac.state === 'closed')) this.shut();
    if (!this.check) { const ac = this.ac; if (ac) this.seen = ac.currentTime; this.check = setTimeout(() => { this.check = 0; if (ac && ac === this.ac && !document.hidden && (ac.state !== 'running' || ac.currentTime === this.seen)) this.bad = true; }, 700); } // 點了還是沒動靜，下一次點擊就重開
    if (this.ac) { if (this.ac.state !== 'running') this.ac.resume()?.catch(() => {}); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    const ac = this.ac = new A(); ac.onstatechange = () => { if (ac === this.ac && ac.state === 'interrupted') this.bad = true; }; if (ac.state !== 'running') ac.resume()?.catch(() => {});
    this.out = ac.createGain(); this.out.gain.value = Save.d.mute ? 0 : .5; const lim = ac.createDynamicsCompressor(); this.out.connect(lim).connect(ac.destination);
    const b = this.noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  },
  mute(m) { if (this.out) this.out.gain.value = m ? 0 : .5; },
  tone(f0, f1, len, type = 'square', vol = .2, at = 0) {
    if (!this.ac) return; const t = this.ac.currentTime + at, o = this.ac.createOscillator(), g = this.ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + len);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len);
    o.connect(g).connect(this.out); o.start(t); o.stop(t + len);
  },
  hiss(f0, f1, len, vol = .3, at = 0) {
    if (!this.ac) return; const t = this.ac.currentTime + at, s = this.ac.createBufferSource(), f = this.ac.createBiquadFilter(), g = this.ac.createGain();
    s.buffer = this.noise; s.loop = true; f.type = 'lowpass'; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len);
    s.connect(f).connect(g).connect(this.out); s.start(t, Math.random() * .5); s.stop(t + len);
  },
  // 龍吼：直接算出整段波形。聲帶脈衝的間隔和力道都不規則（規則就會像引擎），再混入大量喉嚨氣聲，
  // 通過會移動的口腔共鳴，最後加洞穴殘響。約 3 秒（t 除以 .8 是整段縮短的比例）
  wave: null,
  render() {
    if (this.wave) return this.wave; const R = 32000, L = 3.05, N = R * L | 0, out = new Float32Array(N); let seed = 20131; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647 * 2 - 1;
    const curve = (P, t) => { for (let i = 1; i < P.length; i++) if (t < P[i][0]) { const [a, x] = P[i - 1], [b, y] = P[i], u = (t - a) / (b - a); return x + (y - x) * u * u * (3 - 2 * u); } return P[P.length - 1][1]; };
    const pitch = [[0, 58], [.45, 104], [1.1, 92], [1.9, 66], [2.9, 38]], loud = [[0, 0], [.1, .25], [.42, 1], [1.25, .92], [2, .55], [2.9, 0]], F = [[[0, 260], [.45, 560], [1.2, 480], [2.8, 210]], [[0, 620], [.45, 1050], [1.2, 880], [2.8, 480]], [[0, 1900], [.45, 2500], [1.3, 2200], [2.8, 1500]]], amp = [1, .62, .2], bw = [130, 210, 480];
    const voices = [[1, .9], [1.47, .4], [.53, .7]].map(([k, v]) => ({ k, v, ph: 0, per: 1, a: 1, lp: 0 })), z = [[0, 0], [0, 0], [0, 0]], q = [[], [], []]; let breath = 0, rough = 0, slow = 0, low = 0;
    for (let i = 0; i < N; i++) {
      const t = i / R / .8; let x = 0; if (t < 2.95) {
        const f0 = curve(pitch, t); slow += (rnd() - slow) * .0009; rough += (rnd() - rough) * .0045; // 兩層不規則起伏
        let puff = 0; for (const o of voices) { o.ph += f0 * o.k * o.per * (1 + slow * 3) / R; if (o.ph >= 1) { o.ph -= 1; o.per = 1 + rnd() * .2; o.a = .55 + Math.abs(rnd()) * .7; } const g = o.ph < .55 ? Math.sin(o.ph / .55 * Math.PI) ** 2 : -.35 * Math.sin((o.ph - .55) / .45 * Math.PI); x += g * o.a * o.v; puff += Math.max(0, g) * o.v; }
        const n = rnd(); breath += (n - breath) * .33; x = x * .5 + breath * (1.15 + puff * 1.5); x *= curve(loud, t) * Math.max(.25, 1 + rough * 9);
      }
      if (i % 32 === 0) for (let k = 0; k < 3; k++) { const f = curve(F[k], t), w = 2 * Math.PI * f / R, p = Math.exp(-Math.PI * bw[k] / R); q[k] = [2 * p * Math.cos(w), -p * p, (1 - p * p) * .5]; }
      let y = 0; for (let k = 0; k < 3; k++) { const [a, b, g] = q[k], v = x * g + a * z[k][0] + b * z[k][1]; z[k][1] = z[k][0]; z[k][0] = v; y += v * amp[k]; } low += (x - low) * .035; out[i] = Math.tanh((y * 2.6 + low * .55) * 1.5);
    }
    const D = [.0437, .0671, .0913, .1279].map(d => ({ b: new Float32Array(d * R | 0), i: 0, l: 0 })); let pk = 0; for (let i = 0; i < N; i++) { const x = out[i]; let w = 0; for (const d of D) { const v = d.b[d.i]; d.l += (v - d.l) * .3; d.b[d.i] = x * .5 + d.l * .72; d.i = (d.i + 1) % d.b.length; w += v; } const e = Math.min(1, (N - i) / (R * .4)); out[i] = (x + w * .2) * e; pk = Math.max(pk, Math.abs(out[i])); } for (let i = 0; i < N; i++) out[i] *= .95 / pk;
    return this.wave = out;
  },
  growl() { const ac = this.ac, w = this.render(), b = ac.createBuffer(1, w.length, 32000), s = ac.createBufferSource(), g = ac.createGain(); b.copyToChannel(w, 0); s.buffer = b; g.gain.value = 1.25; s.connect(g).connect(this.out); s.start(ac.currentTime + .02); this.next = ac.currentTime + 1.7; }, // 音樂等吼完再進來
  last: {},
  play(n) {
    if (!this.ac) return; const now = this.ac.currentTime, gap = { hit: .05, coin: .04, flap: .2, fire: .09, step: .1, roar: .5 }[n] || 0;
    if (now - (this.last[n] ?? -9) < gap) return; this.last[n] = now;
    if (n === 'jump') this.hiss(900, 200, .18, .3);
    if (n === 'flap') this.hiss(500, 120, .18, .4);
    if (n === 'hit') { this.hiss(1800 + Math.random() * 900, 200, .16, .4); this.tone(140 + Math.random() * 60, 50, .12, 'triangle', .3); }
    if (n === 'step') { this.tone(88, 40, .09, 'sine', .32); this.hiss(700, 150, .06, .1); }
    if (n === 'coin') { this.tone(990, 990, .05, 'square', .07); this.tone(1480, 1480, .12, 'square', .07, .05); }
    if (n === 'gob') this.tone(700 + Math.random() * 300, 180, .2, 'sawtooth', .12);
    if (n === 'boom') { this.hiss(2500, 40, .8, .9); this.tone(120, 25, .6, 'sine', .7); }
    if (n === 'ticket') [880, 1175, 1568].forEach((f, i) => this.tone(f, f, .14, 'triangle', .22, i * .055));
    if (n === 'peg') this.tone(1500, 900, .035, 'square', .09);
    if (n === 'win') [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => this.tone(f, f, .2, 'square', .09, i * .09));
    if (n === 'roar') { this.hush(); this.growl(); }
    if (n === 'quake') { this.hiss(900, 60, 1.1, .7); this.tone(70, 26, 1.2, 'sine', .8); }
    if (n === 'fire') this.hiss(1100, 400, .16, .3);
    if (n === 'revive') { [392, 523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, f * 1.01, .55, 'sine', .13, i * .2)); this.hiss(300, 3000, 1.5, .1); }
    if (n === 'power') [523, 659, 784, 1047].forEach((f, i) => this.tone(f, f, .12, 'square', .1, i * .06));
  },
  // 主畫面音樂：慢板的洞穴搖籃曲，豎琴分解和弦、暖墊音、陶笛旋律。[音高, 八分音符長度]，0 是休止
  TUNE: [[74, 3], [76, 1], [77, 2], [81, 2], [79, 3], [77, 1], [74, 4], [72, 3], [74, 1], [77, 2], [79, 2], [76, 6], [0, 2], [74, 3], [76, 1], [77, 2], [81, 2], [82, 3], [81, 1], [77, 4], [79, 2], [81, 2], [82, 2], [79, 2], [81, 6], [0, 2],
    [86, 3], [84, 1], [82, 2], [77, 2], [84, 3], [82, 1], [79, 4], [81, 3], [79, 1], [77, 2], [74, 2], [81, 6], [0, 2], [82, 3], [81, 1], [79, 2], [74, 2], [77, 2], [79, 2], [82, 2], [86, 2], [85, 4], [81, 2], [76, 2], [81, 6], [0, 2]],
  BARS: [[38, 3], [34, 4], [41, 4], [36, 4], [38, 3], [34, 4], [43, 3], [45, 4], [34, 4], [36, 4], [38, 3], [41, 4], [43, 3], [34, 4], [45, 4], [45, 4]], // 根音、三度是小三還是大三
  bus: null, song: null, pos: 0, on: false,
  voice(m, at, len, vol, type, soft, wob) { // 音量慢慢進來再淡出；旋律另外加一點抖音
    const ac = this.ac, t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(), f = 440 * 2 ** ((m - 69) / 12); o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + soft); g.gain.exponentialRampToValueAtTime(.0008, t + len);
    if (wob) { const l = ac.createOscillator(), a = ac.createGain(); l.frequency.value = 5; a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(f * .006, t + .35); l.connect(a).connect(o.frequency); l.start(t); l.stop(t + len); }
    o.connect(g).connect(this.bus); o.start(t); o.stop(t + len + .02);
  },
  lull() {
    const ac = this.ac, now = ac.currentTime, e = 60 / 92 / 2;
    if (!this.bus) { this.held = this.pos > 0 && this.keep; this.keep = false; const b = this.bus = ac.createGain(), d = ac.createDelay(1), w = ac.createGain(), lp = ac.createBiquadFilter(); b.gain.value = 0; d.delayTime.value = e * 1.5; w.gain.value = .3; lp.frequency.value = 1900; b.connect(this.out); b.connect(d); d.connect(lp).connect(w).connect(this.out); w.connect(d);
      const S = this.song = Array.from({ length: 128 }, () => 0); let p = 0; for (const [m, n] of this.TUNE) { if (m) S[p] = [m, n]; p += n; } }
    if (!this.on) { this.on = true; if (!this.held) this.pos = 0; this.held = false; this.next = now + .12; this.bus.gain.cancelScheduledValues(now); this.bus.gain.setValueAtTime(0, now); this.bus.gain.linearRampToValueAtTime(1.4, now + 1.2); }
    if (this.next < now) this.next = now + .05;
    while (this.next < now + .4) {
      const at = this.next - now, i = this.pos % 128, [r, th] = this.BARS[i >> 3], k = i % 8, lift = r < 38 ? 24 : 12, n = this.song[i];
      if (!k) { this.voice(r + 12, at, e * 7.5, .2, 'triangle', .03); for (const q of [0, th, 7]) this.voice(r + 24 + q, at, e * 8.6, .045, 'sawtooth', e * 2); }
      if (k === 5) this.voice(r + 19, at, e * 3, .12, 'triangle', .02);
      this.voice(r + lift + [0, 7, 12, 12 + th, 19, 12 + th, 12, 7][k], at, e * 3.2, k ? .085 : .11, 'triangle', .006);
      if (n) { this.voice(n[0], at, e * n[1] + .16, .2, 'sine', .05, true); this.voice(n[0] + 12, at, e * n[1] * .7, .028, 'sine', .03); }
      if (k === 0 || k === 5) this.tone(k ? 92 : 78, 46, .16, 'sine', .13, at);
      if (k === 4 && (i >> 3) % 2) this.hiss(2600, 700, .09, .035, at);
      this.next += e; this.pos++;
    }
  },
  hush() { if (!this.on) return; this.on = false; const g = this.bus.gain, t = this.ac.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0, t + .35); },
  tick() { // 簡單的追逐鼓點與低音
    if (!this.ac || !this.music || this.ac.state !== 'running') return; if (this.music === 'home') return this.lull(); this.hush(); const s = 60 / 138 / 2;
    if (this.next < this.ac.currentTime) this.next = this.ac.currentTime + .05;
    while (this.next < this.ac.currentTime + .15) {
      const at = this.next - this.ac.currentTime, i = this.step++ % 32, bass = [82, 82, 98, 82, 110, 98, 82, 73][i >> 2];
      if ([0, 3, 4, 6].includes(i % 8)) this.tone(110, 38, .14, 'sine', .45, at);
      if (i % 4 === 2) this.hiss(5000, 900, .07, .13, at);
      this.tone(bass * (i % 2 ? 2 : 1), bass, s * .8, 'triangle', .16, at);
      if (i % 16 > 11 || i % 16 === 0) this.tone(bass * 4, bass * 4, .1, 'square', .035, at);
      this.next += s;
    }
  }
};
