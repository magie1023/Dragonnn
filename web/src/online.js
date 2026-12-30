// 獨立網站版：排行榜與短碼雲端存檔。沒網路或 Firebase 出錯時，遊戲照常玩、存在手機裡
import { initializeApp } from 'firebase/app';
import { initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, inMemoryPersistence, signInAnonymously, connectAuthEmulator } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator, doc, collection, getDoc, getDocs, setDoc, query, orderBy, limit, where, getCount, serverTimestamp } from 'firebase/firestore/lite';

const K = window.MDKit, S = window.MDSave, $ = i => document.getElementById(i), KEY = 'md-online-1', TOP = 30, ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
if (window.MD_FIREBASE && K && S) {
  const app = initializeApp(window.MD_FIREBASE), auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence, inMemoryPersistence] }), db = getFirestore(app);
  if (window.MD_EMU) { connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true }); connectFirestoreEmulator(db, '127.0.0.1', 8080); }
  // me：code 存檔碼、pid 玩家編號、name 暱稱、rev 雲端第幾版、dirty 有還沒上傳的進度、sent 已上榜的成績
  let me = {}; try { me = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {} const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(me)); } catch {} };
  const wait = p => Promise.race([p, new Promise((_, no) => setTimeout(() => no(Error('timeout')), 12000))]);
  const nice = c => c.slice(0, 4) + '-' + c.slice(4), denied = e => e?.code === 'permission-denied';
  let signing = null; const login = () => auth.currentUser ? Promise.resolve(auth.currentUser) : signing ??= wait(auth.authStateReady().then(() => auth.currentUser || signInAnonymously(auth).then(r => r.user))).finally(() => { signing = null; });
  const newCode = () => [...crypto.getRandomValues(new Uint32Array(8))].map(n => ABC[n % ABC.length]).join('');
  const link = (u, code) => wait(setDoc(doc(db, 'players', u.uid), { code }));

  let opening = null; // 第一次用到線上功能時，才幫玩家開雲端存檔
  const account = () => me.code ? login() : opening ??= (async () => {
    const u = await login(), code = newCode(), data = K.pack(S.d); await wait(setDoc(doc(db, 'saves', code), { data, pid: u.uid, rev: 1, at: serverTimestamp() })); await link(u, code);
    me = { code, pid: u.uid, rev: 1, last: data }; if (K.pack(S.d) !== data) { me.dirty = true; soon(); } keep(); return u;
  })().finally(() => { opening = null; });

  /* ---------- 雲端存檔 ---------- */
  let fails = 0, timer = 0, busy = false, asking = false;
  const soon = (ms = 4000) => { clearTimeout(timer); timer = setTimeout(sync, ms); };
  S.onwrite = () => { if (!me.code) return; me.dirty = true; keep(); soon(); };
  async function sync() {
    if (!me.code || busy || asking) return; if (K.mode === 'run') return soon(8000); busy = true; const code = me.code;
    try {
      await login(); const snap = await wait(getDoc(doc(db, 'saves', code))); if (code !== me.code) return; const c = snap.exists() ? snap.data() : null;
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

  /* ---------- 存檔畫面：改成短碼 ---------- */
  const put = () => { $('codeT').value = me.code ? nice(me.code) : '連線中…'; $('codeCopy').disabled = !me.code; };
  $('codeOut').querySelector('p').textContent = '記住這組碼就好，進度會自動存到雲端。換手機時輸入它就能恢復。第一次存檔請務必點擊複製記好存檔碼。'; $('codeIn').querySelector('p').textContent = '輸入存檔碼來恢復'; $('codeP').placeholder = '例如 ABCD-2345'; $('codeP').rows = $('codeT').rows = 2; $('code').classList.add('web');
  window.MDOnline = {
    code() { put(); account().then(() => { put(); if (me.dirty) soon(0); }).catch(() => { $('codeT').value = K.pack(S.d); $('codeCopy').disabled = false; K.codeSay('連不上雲端，先給你離線用的長碼'); }); },
    async check(text) { // 回傳 true 代表已處理；長碼交給原本的流程
      const code = text.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (code.length !== 8) return false; K.codeSay('找存檔中…', true);
      try {
        const u = await login(), snap = await wait(getDoc(doc(db, 'saves', code))), c = snap.exists() ? snap.data() : null, d = c && K.unpack(c.data); if (!d) { K.codeSay('找不到這組存檔碼，目前進度沒有改變'); return true; }
        if (code === me.code && c.data === K.pack(S.d)) { K.codeSay('這就是你現在的進度', true); return true; }
        const s = await wait(getDoc(doc(db, 'scores', c.pid)));
        if (code === me.code) best(d, S.d); K.codeAsk(d, { before() { me = { code, pid: c.pid, rev: c.rev, last: c.data, name: s.data()?.name, look: s.data()?.look, link: true }; keep(); link(u, code).then(() => { delete me.link; keep(); }).catch(() => {}); } });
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

  if (me.code) { (async () => { try { const u = await login(); if (me.link) { await link(u, me.code); delete me.link; keep(); } } catch {} sync(); })(); }
  addEventListener('online', () => soon(500)); document.addEventListener('visibilitychange', () => { if (!document.hidden) soon(500); });
}
