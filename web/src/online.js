// 獨立網站版：排行榜與短碼雲端存檔。沒網路或 Firebase 出錯時，遊戲照常玩、存在手機裡
import { initializeApp } from 'firebase/app';
import { initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, inMemoryPersistence, signInAnonymously, connectAuthEmulator, GoogleAuthProvider, browserPopupRedirectResolver, signInWithPopup, signInWithCredential, updateCurrentUser, signOut } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator, doc, collection, getDoc, getDocs, setDoc, query, orderBy, limit, where, getCount, serverTimestamp } from 'firebase/firestore/lite';

const K = window.MDKit, S = window.MDSave, $ = i => document.getElementById(i), KEY = 'md-online-1', TOP = 30, ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
if (window.MD_FIREBASE && K && S) {
  const app = initializeApp(window.MD_FIREBASE), auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence, inMemoryPersistence] }), db = getFirestore(app);
  if (window.MD_EMU) { connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true }); connectFirestoreEmulator(db, '127.0.0.1', 8080); }
  // me：uid 這支手機登入的帳號、g 用 Google 登入時的 Email、code 存檔碼、pid 玩家編號、name 暱稱、rev 雲端第幾版、dirty 有還沒上傳的進度、sent 已上榜的成績
  let me = {}; try { me = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {} const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(me)); } catch {} };
  const wait = p => Promise.race([p, new Promise((_, no) => setTimeout(() => no(Error('timeout')), 12000))]);
  const nice = c => c.slice(0, 4) + '-' + c.slice(4), denied = e => e?.code === 'permission-denied';
  let signing = null; const login = () => auth.currentUser ? Promise.resolve(auth.currentUser) : signing ??= wait(auth.authStateReady().then(() => auth.currentUser || signInAnonymously(auth).then(r => r.user))).finally(() => { signing = null; });
  const newCode = () => [...crypto.getRandomValues(new Uint32Array(8))].map(n => ABC[n % ABC.length]).join('');
  const link = (u, code) => wait(setDoc(doc(db, 'players', u.uid), { code }));

  let opening = null; // 第一次用到線上功能時，才幫玩家開雲端存檔
  const account = () => me.code ? login() : opening ??= (async () => {
    const u = await login(), code = newCode(), data = K.pack(S.d); await wait(setDoc(doc(db, 'saves', code), { data, pid: u.uid, rev: 1, at: serverTimestamp() })); await link(u, code);
    me = { code, pid: u.uid, rev: 1, last: data, uid: u.uid, g: me.g }; if (K.pack(S.d) !== data) { me.dirty = true; soon(); } keep(); return u;
  })().finally(() => { opening = null; });

  /* ---------- 雲端存檔 ---------- */
  let fails = 0, timer = 0, busy = false, asking = false;
  const soon = (ms = 4000) => { clearTimeout(timer); timer = setTimeout(sync, ms); };
  S.onwrite = () => { if (!me.code) return; me.dirty = true; keep(); soon(); };
  async function sync() {
    if (!me.code || busy || asking) return; if (K.mode === 'run') return soon(8000); busy = true; const code = me.code;
    try {
      await whose(await login()); if (asking || code !== me.code) return; const snap = await wait(getDoc(doc(db, 'saves', code))); if (code !== me.code) return; const c = snap.exists() ? snap.data() : null;
      if (c && c.rev !== me.rev) { const d = K.unpack(c.data); if (!d) { if (K.mode === 'home' && !sessionStorage.getItem('md-new')) { sessionStorage.setItem('md-new', 1); location.reload(); } return; } /* 看不懂代表存檔來自更新的版本：重新整理拿新版，絕不能用舊的蓋掉 */ if (d && K.mode === 'run') return soon(8000); if (d && c.data !== K.pack(S.d)) return clash(d, c); me.rev = c.rev; }
      const data = K.pack(S.d); if (c && data !== me.last) { await wait(setDoc(doc(db, 'saves', code), { data, pid: c.pid, rev: c.rev + 1, at: serverTimestamp() })); me.rev = c.rev + 1; me.last = data; }
      me.dirty = K.pack(S.d) !== data; keep(); await score(); fails = 0; if (me.dirty) soon();
    } catch { soon(Math.min(15e3 * 2 ** fails++, 9e5)); } finally { busy = false; }
  }
  // 同一個玩家的兩份進度合在一起時，紀錄和成就取高的，不會變少
  const best = (d, o) => { for (const k of ['far', 'hs', 'total', 'gobs', 'booms', 'heaven', 'revs', 'unic', 'gold', 'devil', 'safe']) d[k] = Math.max(d[k] || 0, o[k] || 0); return d; };
  function adopt(c) { me.rev = c.rev; me.last = c.data; keep(); }
  function clash(d, c) { // 同一個存檔碼在別支手機玩過
    best(d, S.d); if (!me.dirty) { S.d = d; adopt(c); if (K.pack(d) !== c.data) { me.dirty = true; keep(); soon(); } try { localStorage.setItem('md-save-1', JSON.stringify(d)); } catch {} S.onload?.(); return; }
    if (K.mode !== 'home') return soon(8000); asking = true; K.show('code');
    K.codeAsk(d, { title: '兩支手機的進度不一樣', note: '選一份留下，另一份會被蓋掉。', no: '用這支手機的', yes: '用雲端的', col: '雲端', before() { asking = false; adopt(c); }, cancel() { asking = false; best(S.d, d); S.write(); me.rev = c.rev; me.last = null; keep(); K.codeSay('好，保留這支手機的進度', true); soon(100); } });
  }
  // 排行榜只在創新高、改暱稱或換造型時上傳；太快或被擋下時，下次同步會再試。只換造型的話等 20 秒，連續換好幾次只寫最後一次
  let dressT = 0, hurry = false, noLook = 0; const dressed = () => me.name && me.look !== K.myFace() && Date.now() > noLook;
  async function score() {
    if (!me.name) return; const hs = Math.floor(S.d.hs || 0), far = Math.floor(S.d.far || 0), k = me.name + '|' + hs + '|' + far, look = K.myFace(), rec = k !== me.sent; if (!rec && !dressed()) return;
    if (!rec && !(hurry && ['home', 'over'].includes(K.mode))) { if (!hurry) { clearTimeout(dressT); dressT = setTimeout(() => { hurry = true; sync(); }, 20000); } return; } // 飛到一半不寫，免得影響新紀錄的時間檢查
    const r = doc(db, 'scores', me.pid), old = (await wait(getDoc(r))).data(), base = { name: me.name, hs: Math.max(hs, old?.hs || 0), far: Math.max(far, old?.far || 0), at: serverTimestamp() }; clearTimeout(dressT); hurry = false;
    if (old?.look || Date.now() > noLook) try { await wait(setDoc(r, { ...base, look })); me.look = look; } catch (e) { // 規則還沒更新時不能寫造型，成績要照樣上傳
      if (!denied(e) || old?.look) throw e; if (rec) await wait(setDoc(r, base)); noLook = Date.now() + 6e5; } else await wait(setDoc(r, base));
    me.sent = k; keep(); cache = {};
  }

  /* ---------- Google 登入（選用） ---------- */
  // players/{Google uid} 記著這個帳號用哪個存檔碼，所以換手機登入就找得回來。先用另一個 app 登入，玩家選好進度才換掉目前的帳號，中途取消就什麼都沒變
  let g2 = null, pend = false, sure = false, seen = false, logging = false;
  const UA = navigator.userAgent, LINE = / Line\//i.test(UA), INAPP = LINE || /FBAN|FBAV|FB_IAB|Instagram|Barcelona|MicroMessenger|; wv\)/i.test(UA); // Google 會擋 App 內建瀏覽器
  function ready() { // 一打開存檔頁就先準備好，按下按鈕才能馬上開視窗，不會被 Safari 擋
    if (g2 || me.g || INAPP) return; const a = initializeApp(window.MD_FIREBASE, 'google'), au = initializeAuth(a, { persistence: inMemoryPersistence, popupRedirectResolver: browserPopupRedirectResolver }), d = getFirestore(a);
    if (window.MD_EMU) { connectAuthEmulator(au, 'http://127.0.0.1:9099', { disableWarnings: true }); connectFirestoreEmulator(d, '127.0.0.1', 8080); } g2 = { au, d };
  }
  async function whose(u) { // 確認這支手機的帳號有對到目前的存檔碼
    if (me.g && u.isAnonymous) { delete me.g; gate(); } if (me.uid && me.uid !== u.uid) me.link = true; me.uid = u.uid;
    if (me.link) { await link(u, me.code); delete me.link; } keep(); if (!me.g || seen || K.mode !== 'home') return;
    const code = await codeOf(db, u); seen = true; if (code && code !== me.code) await pick(db, u, code); // 同一個帳號在別支手機換了存檔
  }
  const codeOf = async (d, u) => (await wait(getDoc(doc(d, 'players', u.uid)))).data()?.code;
  const blank = d => !['total', 'far', 'hs', 'coins', 'tix', 'gifts'].some(k => d[k]);
  const enter = async u => { if (auth.currentUser?.uid !== u.uid) await updateCurrentUser(auth, u); me.uid = u.uid; me.g = u.email || 'Google'; seen = true; keep(); };
  const mine = async u => { await enter(u); me.link = true; keep(); await link(u, me.code); delete me.link; me.sent = null; keep(); }; // 帳號改記這支手機的存檔
  async function pick(d, u, code) { // 帳號裡已有另一份存檔
    const snap = await wait(getDoc(doc(d, 'saves', code))); if (!snap.exists()) { await mine(u); return true; } const c = snap.data(), got = K.unpack(c.data); if (!got) throw Error('old');
    const s = (await wait(getDoc(doc(d, 'scores', c.pid)))).data(), old = me.code, empty = blank(S.d); asking = pend = true; if ($('code').hidden) K.show('code');
    K.codeAsk(got, { title: '這個 Google 帳號已經有進度', note: `選一份接著玩。沒選的不會刪除，之後輸入它的存檔碼就能找回。帳號裡的是 ${nice(code)}，這支手機的是 ${nice(old)}。`, no: '用這支手機的', yes: '用帳號裡的', col: '帳號',
      before() { asking = pend = false; me = { code, pid: c.pid, rev: c.rev, last: c.data, name: s?.name, look: s?.look, uid: me.uid, g: me.g }; keep(); enter(u).then(() => { gate(); soon(100); }).catch(() => {}); },
      cancel() { asking = pend = false; mine(u).then(() => { put(); K.codeSay('登入好了，保留這支手機的進度', true); soon(100); }).catch(() => { put(); K.codeSay('連線不穩，等一下會自動再試'); soon(); }); } });
    if (empty) { $('codeYes').click(); K.codeSay('登入好了，進度回來了', true); } return false;
  }
  async function google() {
    if (logging || !g2) return; logging = true; K.codeSay('登入中…', true);
    try {
      const p = new GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' }); const u = (await (window.MD_EMU?.token ? signInWithCredential(g2.au, GoogleAuthProvider.credential(window.MD_EMU.token)) : signInWithPopup(g2.au, p))).user;
      await account(); for (let i = 0; i < 2 && me.dirty; i++) { while (busy) await new Promise(r => setTimeout(r, 100)); await sync(); } if (asking) return;
      const code = await codeOf(g2.d, u); if (code && code !== me.code) { if (!await pick(g2.d, u, code)) return; } else if (code) await enter(u); else await mine(u);
      put(); K.codeSay('登入好了，換手機時登入就能接著玩', true); soon(100);
    } catch (e) {
      const c = e?.code || ''; put(); K.codeSay(/closed-by-user|cancelled/.test(c) ? '登入取消了，進度沒有改變' : /blocked/.test(c) ? '登入視窗被瀏覽器擋住了，請再按一次' : /not-allowed|unauthorized-domain|configuration-not-found/.test(c) ? 'Google 登入還沒開放，請先用存檔碼' : e?.message === 'old' ? '遊戲有新版本，請重新整理後再登入' : '登入沒有成功，請檢查網路後再試');
    } finally { logging = false; }
  }
  async function leave() { // 登出：確定都存到雲端了，才把這支手機清成新玩家
    if (!sure) { sure = true; gate(); return K.codeSay('登出後這支手機會從頭開始，進度留在你的帳號裡，再登入就會回來。'); }
    if (logging) return; logging = true; K.codeSay('存檔中…', true);
    try {
      while (busy) await new Promise(r => setTimeout(r, 100)); me.dirty = true; await sync(); if (asking) return; const u = auth.currentUser;
      if (me.dirty || me.last !== K.pack(S.d) || !u || await codeOf(db, u) !== me.code) throw Error('unsaved');
      S.onwrite = null; clearTimeout(timer); await signOut(auth); localStorage.removeItem(KEY); localStorage.setItem('md-save-1', JSON.stringify({ at: Date.now(), mute: S.d.mute, nodot: S.d.nodot })); location.reload();
    } catch { sure = false; gate(); K.codeSay('進度還沒存到雲端，先不登出。請檢查網路後再試'); } finally { logging = false; }
  }
  new MutationObserver(() => { if ($('codeM').textContent) $('codeM').scrollIntoView({ block: 'nearest' }); }).observe($('codeM'), { childList: true }); // 小螢幕時訊息在紙的最下面，捲過去才看得到
  $('code').querySelector('h2').textContent = '存檔';
  $('codeOut').insertAdjacentHTML('beforebegin', `<div class="cbox" id="gBox"><p id="gP"></p><button id="gIn"><svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.7 1.2 9.2 3.6l6.9-6.9C35.9 2.4 30.5 0 24 0 14.6 0 6.5 5.4 2.6 13.2l8 6.2C12.4 13.7 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M47 24.6c0-1.6-.2-3.1-.4-4.600H24v9h12.900c-.6 3-2.200 5.500-4.800 7.200l7.7 6C44.400 38 47 31.800 47 24.6z"/><path fill="#FBBC05" d="M10.500 28.600a14.500 14.500 0 0 1 0-9.200l-8-6.200a24 24 0 0 0 0 21.600z"/><path fill="#34A853" d="M24 48c6.500 0 11.900-2.100 15.900-5.800l-7.7-6c-2.200 1.500-4.900 2.300-8.200 2.300-6.300 0-11.600-4.200-13.500-9.900l-8 6.200C6.500 42.600 14.600 48 24 48z"/></svg>使用 Google 登入</button><button id="gOut"></button><a id="gOpen" href="?openExternalBrowser=1">用瀏覽器打開</a></div>`);
  function gate() {
    $('gP').textContent = me.g ? `已登入 ${me.g}，進度會自動存到帳號裡。` : INAPP ? '這裡不能用 Google 登入。請先複製存檔碼，再改用 Safari 或 Chrome 打開遊戲。' : '不想記存檔碼，登入就好，換手機也能接著玩。遊戲管理者看得到你的 Email，排行榜只顯示暱稱。';
    $('gIn').hidden = !!me.g || INAPP; $('gOut').hidden = !me.g; $('gOut').textContent = sure ? '確定登出' : '登出'; $('gOpen').hidden = !!me.g || !LINE;
    $('codeOut').querySelector('p').textContent = me.g ? '不用 Google 時，也可以用這組存檔碼恢復。' : '記住這組碼就好，進度會自動存到雲端。換手機時輸入它就能恢復。第一次存檔請務必點擊複製記好存檔碼。';
  }
  $('gIn').addEventListener('click', google); $('gOut').addEventListener('click', leave); $('codeX').addEventListener('click', () => { if (pend) asking = pend = false; });
  const seeAsk = () => { $('gBox').hidden = !$('codeAsk').hidden; }; new MutationObserver(seeAsk).observe($('codeAsk'), { attributes: true, attributeFilter: ['hidden'] });

  /* ---------- 存檔畫面：改成短碼 ---------- */
  const put = () => { gate(); $('codeT').rows = 1; $('codeT').value = me.code ? nice(me.code) : '連線中…'; $('codeCopy').disabled = !me.code; };
  $('codeIn').querySelector('p').textContent = '輸入存檔碼來恢復'; $('codeP').placeholder = '例如 ABCD-2345'; $('codeP').rows = $('codeT').rows = 1; $('code').classList.add('web');
  window.MDOnline = {
    code() { sure = false; put(); ready(); account().then(() => { put(); if (me.dirty) soon(0); }).catch(() => { $('codeT').value = K.pack(S.d); $('codeT').rows = 3; $('codeCopy').disabled = false; K.codeSay('連不上雲端，先給你離線用的長碼'); }); },
    async check(text) { // 回傳 true 代表已處理；長碼交給原本的流程
      const code = text.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (code.length !== 8) return false; K.codeSay('找存檔中…', true);
      try {
        const u = await login(), snap = await wait(getDoc(doc(db, 'saves', code))), c = snap.exists() ? snap.data() : null, d = c && K.unpack(c.data); if (!d) { K.codeSay('找不到這組存檔碼，目前進度沒有改變'); return true; }
        if (code === me.code && c.data === K.pack(S.d)) { K.codeSay('這就是你現在的進度', true); return true; }
        const s = await wait(getDoc(doc(db, 'scores', c.pid)));
        if (code === me.code) best(d, S.d); K.codeAsk(d, { before() { me = { code, pid: c.pid, rev: c.rev, last: c.data, name: s.data()?.name, look: s.data()?.look, link: true, uid: me.uid, g: me.g }; keep(); link(u, code).then(() => { delete me.link; keep(); }).catch(() => {}); } });
      } catch { K.codeSay('連不上雲端，請檢查網路後再試'); } return true;
    }
  };

  /* ---------- 排行榜 ---------- */
  // 主頁面的木牌畫在畫布上，這裡放一顆透明按鈕蓋在上面
  $('home').insertAdjacentHTML('beforeend', '<button id="rankBtn" aria-label="排行榜"></button>');
  const seat = () => { const V = denView(innerWidth, innerHeight), [x, y, w, h] = BOARD, s = $('rankBtn').style, p = 6; s.left = V.cx + x * V.s - p + 'px'; s.top = V.cy + y * V.s - p + 'px'; s.width = w * V.s + p * 2 + 'px'; s.height = h * V.s + p * 2 + 'px'; }; seat(); addEventListener('resize', seat);
  document.body.insertAdjacentHTML('beforeend', `<section id="rank" class="screen sheet full" hidden><div class="card"><h2>排行榜</h2><button id="rankX" class="x" aria-label="關閉">✕</button>
    <div class="row tabs"><button data-k="hs">最高分</button><button data-k="far">最遠</button></div><div id="rankL"></div>
    <div id="rankMe"><p id="rankI"></p><form id="rankF"><input id="rankN" maxlength="20" placeholder="你的暱稱" aria-label="你的暱稱" autocomplete="off" enterkeyhint="done"><button class="ok">上榜</button></form><button id="rankE">改暱稱</button><p id="rankM" role="status"></p><p id="rankS">若未存檔，將無法保存排行</p></div></div></section>`);
  K.SCR.push('rank'); let by = 'hs', cache = {}, edit = false, turn = 0; const say = t => { $('rankM').textContent = t; }, el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; e.textContent = x; return e; };
  const val = (k, n) => K.num(n || 0) + (k === 'far' ? ' m' : '');
  async function load(k) {
    const old = cache[k]; if (old && Date.now() - old.t < 30000) return old; await login(); const q = collection(db, 'scores'), list = (await wait(getDocs(query(q, orderBy(k, 'desc'), limit(TOP))))).docs.map(d => ({ id: d.id, ...d.data() }));
    let pos = list.findIndex(r => r.id === me.pid) + 1, mine = list[pos - 1]; if (mine) pos = list.findIndex(r => r[k] === mine[k]) + 1; /* 同分算同名次 */ if (!pos && me.name) { mine = (await wait(getDoc(doc(db, 'scores', me.pid)))).data(); if (mine) pos = (await wait(getCount(query(q, where(k, '>', mine[k]))))).data().count + 1; }
    return cache[k] = { t: Date.now(), list, pos, mine };
  }
  function foot(r) { const need = !me.name || edit; $('rankF').hidden = !need; $('rankE').hidden = need; $('rankI').textContent = !me.name ? '取個暱稱，你的最高紀錄就會上榜' : edit ? '換一個新暱稱' : r?.pos ? `你是第 ${r.pos} 名，${val(by, r.mine[by])}` : me.name; }
  async function rank() {
    const k = by, n = ++turn; for (const b of $('rank').querySelectorAll('.tabs button')) b.setAttribute('aria-pressed', b.dataset.k === k); foot(cache[k]); if (!cache[k]) $('rankL').replaceChildren(el('p', 'wait', '載入中…'));
    try {
      const r = await load(k); if (n !== turn) return; let last = null, place = 0; const ol = document.createElement('ol');
      r.list.forEach((x, i) => { if (x[k] !== last) { place = i + 1; last = x[k]; } const li = el('li', (x.id === me.pid ? 'me ' : '') + (place < 4 ? 'p' + place : ''), ''); li.append(el('i', '', place), K.face(x.id === me.pid ? K.myFace() : x.look), el('b', '', String(x.name).slice(0, 24)), el('span', '', val(k, +x[k]))); ol.append(li); });
      $('rankL').replaceChildren(r.list.length ? ol : el('p', 'wait', '還沒有人上榜，來當第一個吧')); foot(r);
    } catch { if (n === turn) $('rankL').replaceChildren(el('p', 'wait', '連不上排行榜，請檢查網路後再試')); }
  }
  const tap = (id, f) => $(id).addEventListener('click', f);
  tap('rankBtn', () => { edit = false; say(''); K.show('rank'); rank(); if (dressed()) { hurry = true; soon(100); } }); tap('rankX', () => { $('rankN').blur(); K.show('home'); }); tap('rankE', () => { edit = true; $('rankN').value = me.name; foot(); $('rankN').focus(); });
  $('rank').querySelector('.tabs').addEventListener('click', e => { const k = e.target.dataset?.k; if (k) { by = k; say(''); rank(); } });
  $('rankF').addEventListener('submit', async e => {
    e.preventDefault(); const name = [...$('rankN').value.normalize('NFC').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').replace(/\s+/g, ' ').trim()].slice(0, 10).join(''); if (!name) return say('請先輸入暱稱'); if (busy) return say('進度同步中，請再按一次'); const b = $('rankF').querySelector('button'), was = me.name; b.disabled = true; say('上傳中…'); busy = true;
    try { const u = await account(); if (me.link) { await link(u, me.code); delete me.link; } me.name = name; await score(); edit = false; $('rankN').blur(); say(''); keep(); rank(); } catch (x) { if (was) me.name = was; else delete me.name; keep(); say(denied(x) ? '剛剛才上傳過，等幾秒再試' : '連不上網路，請稍後再試'); } finally { b.disabled = false; busy = false; }
  });

  if (me.code) sync();
  addEventListener('online', () => soon(500)); document.addEventListener('visibilitychange', () => { if (!document.hidden) soon(500); });
}
