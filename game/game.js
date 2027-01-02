{
const { Engine, Bodies, Body, Composite, Events } = Matter;
const $ = i => document.getElementById(i), rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.random() * a.length | 0], clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, M = 21; // 21 單位 = 1 公尺

/* ---------- 商店與任務資料 ---------- */
const UPS = [
  { id: 'hp', n: '厚實龍鱗', p: '多一顆心', cost: [5000, 10000] }, { id: 'fly', n: '強壯翅膀', p: '能連續拍更多次' }, { id: 'fire', n: '烈焰之喉', p: '噴火更久' },
  { id: 'rage', n: '壞脾氣', p: '噴火充能更快' }, { id: 'magnet', n: '磁力', p: '磁鐵更久' }, { id: 'rocket', n: '火箭燃料', p: '火箭更久' }, { id: 'shield', n: '雷電護盾', p: '護盾更久' }];
// 有寫 cost 的能力照表收費，買完就沒有了；其他的都是 5 級。以前買超過的只算到上限（lv）
const upMax = u => u.cost?.length || 5, upCost = (u, l) => (u.cost || [200, 400, 600, 800, 1200])[l], POT = 250;
const COLORS = { skin: ['主色', 300, Object.keys(SKINS)], sec: ['副色', 200, Object.keys(SECS)], stone: ['岩石', 300, Object.keys(STONES)], bg: ['背景', 200, Object.keys(BGS)], gskin: ['哥布林膚色', 200, Object.keys(GSKIN)] };
const CNAME = { red: '赤紅', rose: '玫瑰', orange: '亮橙', blue: '深藍', coal: '炭黑', white: '雪白', jade: '翡翠', violet: '暮紫', sand: '沙色', pink: '粉紅', yellow: '鮮黃', sky: '天藍', ash: '灰白', wine: '酒紅', teal: '藍綠', ochre: '赭石', mauve: '藕紫', moss: '苔綠', clay: '陶土', brown: '深褐', maroon: '暗紅', navy: '海軍藍', forest: '森林綠', black: '純黑', green: '草綠', purple: '深紫', ice: '冰藍', lava: '熔岩', gold: '黃金', dusk: '暮紅', aqua: '湖水', plum: '梅紫', gray: '灰石', lime: '萊姆綠', lilac: '丁香紫', mint: '薄荷', onyx: '墨黑' };
// 成就：名稱和門檻都在這裡改，第三格是稀有度（0 銅、1 銀、2 金、3 彩色），圖案在 art.js 的 BADGE。達成與否直接從累計數字算出來，所以改門檻不用動存檔。hide 的在達成前顯示 ???
const ACH = [
  { t: '單局飛行距離', k: 'far', u: 'm', do: '單局飛到', l: [[500, '起床氣', 0], [1000, '越飛越氣', 0], [2500, '氣鼠了！', 1], [5000, '全村的惡夢', 2]] },
  { t: '毫髮無傷', k: 'safe', u: 'm', do: '沒被炸到，連續飛奔', l: [[1000, '炸不到我', 0], [2500, '炸藥絕緣體', 1], [5000, '無傷挑戰', 2]] }, // 扣血、復活、新一局都從 0 重算
  { t: '壓扁哥布林', k: 'gobs', u: '隻', do: '累計壓扁', l: [[500, '不小心踩到', 0], [2000, '哥布林鬆餅', 1], [10000, '瀕臨絕種', 2]] },
  { t: '引爆炸藥桶', k: 'booms', u: '個', do: '累計引爆', l: [[100, '小心火燭', 0], [500, '拆彈失敗', 1], [2000, '移動煙火秀', 2]] },
  { t: '收集金幣', k: 'gold', u: '枚', do: '局內累計獲得', l: [[1000, '惡龍的零用錢', 0], [5000, '惡龍的存錢筒', 1], [10000, '惡龍的財寶山', 2]] },
  { t: '變裝', k: 'unic', say: '用白龍、翅膀、角、尾巴cosplay獨角獸', l: [[1, '真假獨角獸', 2]] },
  { t: '隱藏成就', k: 'heaven', hide: '第一次飛進天堂', l: [[1, '龍也會上天堂', 3]] },
  { t: '隱藏成就', k: 'revs', hide: '單局用完三次復活', l: [[1, '打不死的惡龍', 3]] },
  { t: '隱藏成就', k: 'devil', hide: '「完全的」成為魔王之龍', clue: 1, l: [[1, '魔王現世', 3]] }]; // clue：達成前就把敘述當提示顯示
const DEVIL = { jet: 'cape', blaze: 'black', bolt: 'purple', skin: 'onyx', sec: 'wine', horn: 'demon', hat: 'crown', tail: 'flame', claw: 'hook' };
function devil() { const d = Save.d; if (d.devil || !G.rush || !G.fires || Object.keys(DEVIL).some(k => d.wear[k] !== DEVIL[k])) return; d.devil = 1; Save.write(); } // 同一局衝刺（撿到或開局付費）和噴火都有過，不分先後
const FREE = { skin: 'red', sec: 'sand', stone: 'teal', bg: 'purple', gskin: 'green' };
const LOOKS = [['horn', 'bone', '黑曜犄角', 0], ['horn', 'gold', '黃金犄角', 250], ['horn', 'bull', '蠻牛角', 300], ['horn', 'ram', '羊卷角', 350], ['horn', 'flame', '火焰犄角', 400], ['horn', 'spikes', '刺角', 350], ['horn', 'antler', '鹿角', 450], ['horn', 'unicorn', '獨角獸角', 600], ['horn', 'demon', '魔王角', 1000],
  ['hat', 'none', '不戴帽子', 0], ['hat', 'party', '派對帽', 150], ['hat', 'chef', '廚師帽', 200], ['hat', 'shower', '浴帽', 250], ['hat', 'duck', '小黃鴨', 300], ['hat', 'cowboy', '牛仔帽', 250], ['hat', 'santa', '聖誕帽', 300], ['hat', 'pirate', '海盜帽', 400], ['hat', 'tophat', '紳士高帽', 400], ['hat', 'viking', '維京頭盔', 500], ['hat', 'afro', '彩虹爆炸頭', 600], ['hat', 'wizard', '巫師帽', 700], ['hat', 'crown', '國王王冠', 1200], ['hat', 'mouse', '老鼠耳朵', 0, ['far', 2500]], ['hat', 'halo', '天使光環', 0, ['heaven', 1]], // 第五格是要達成的成就（要和 ACH 的門檻一致），沒達成就不會出現在商店
  ['tail', 'spade', '矛尖尾巴', 0], ['tail', 'mace', '流星錘尾巴', 350], ['tail', 'flame', '燃燒尾巴', 600], ['tail', 'ribbon', '飄逸彩帶', 200], ['tail', 'bow', '飄飄蝴蝶結', 250], ['tail', 'heart', '愛心尾巴', 250], ['tail', 'bell', '金鈴鐺', 300], ['tail', 'balloon', '綁氣球', 300], ['tail', 'fox', '蓬蓬狐狸尾', 350], ['tail', 'fin', '人魚尾鰭', 400], ['tail', 'lamp', '小燈籠', 400], ['tail', 'scorpion', '毒蠍尾針', 450], ['tail', 'star', '流星魔杖', 500], ['tail', 'gem', '水晶叢', 550], ['tail', 'peacock', '孔雀羽扇', 800], ['claw', 'bone', '黑曜爪', 0], ['claw', 'iron', '鐵爪', 200], ['claw', 'gold', '黃金爪', 450], ['claw', 'bear', '熊掌', 300], ['claw', 'web', '鴨蹼', 300], ['claw', 'hook', '鷹勾爪', 350], ['claw', 'saber', '軍刀長爪', 600], ['claw', 'crystal', '水晶爪', 800],
  ['claw', 'flip', '夾腳拖', 150], ['claw', 'sneaker', '運動鞋', 250], ['claw', 'rain', '黃雨靴', 250], ['claw', 'bunny', '兔兔拖鞋', 350], ['claw', 'cowboy', '牛仔靴', 400], ['claw', 'jester', '小丑鞋', 450], ['claw', 'roller', '輪鞋', 500], ['claw', 'armor', '騎士鐵靴', 700],
  ['ghat', 'cap', '哥布林小帽', 0], ['ghat', 'bald', '光頭', 100], ['ghat', 'bucket', '水桶', 150], ['ghat', 'party', '派對帽', 150], ['ghat', 'chef', '廚師帽', 200], ['ghat', 'frog', '青蛙帽', 250], ['ghat', 'cowboy', '牛仔帽', 250], ['ghat', 'santa', '聖誕帽', 300], ['ghat', 'pumpkin', '南瓜頭', 300], ['ghat', 'pirate', '海盜帽', 350], ['ghat', 'viking', '維京頭盔', 400], ['ghat', 'crown', '小王冠', 600],
  ['gfit', 'tunic', '粗布衣', 0], ['gfit', 'prison', '條紋囚服', 200], ['gfit', 'beach', '花襯衫', 250], ['gfit', 'suit', '西裝領帶', 300], ['gfit', 'ninja', '忍者服', 350], ['gfit', 'bones', '骷髏裝', 350], ['gfit', 'knight', '騎士鎧甲', 450], ['gfit', 'hero', '英雄披風', 500],
  ['gear', 'none', '沒有配件', 0], ['gear', 'clown', '小丑鼻', 100], ['gear', 'mustache', '翹鬍子', 150], ['gear', 'patch', '獨眼罩', 150], ['gear', 'beard', '白鬍子', 200], ['gear', 'shades', '墨鏡', 250],
  ['garm', 'spear', '長矛', 0], ['garm', 'pan', '平底鍋', 150], ['garm', 'fish', '大魚', 200], ['garm', 'fork', '大叉子', 200], ['garm', 'mallet', '玩具槌', 250], ['garm', 'umbrella', '雨傘', 300],
  ['jet', 'rocket', '紅色火箭', 0], ['jet', 'firework', '沖天煙火', 350], ['jet', 'double', '雙桶火箭筒', 400], ['jet', 'broom', '魔法掃帚', 500], ['jet', 'cloud', '筋斗雲', 600], ['jet', 'plane', '螺旋槳飛機', 700], ['jet', 'angel', '天使翅膀', 800], ['jet', 'cape', '魔王披風', 1000], ['jet', 'phoenix', '鳳凰火翼', 1200],
  ['blaze', 'orange', '橘色火焰', 0], ['blaze', 'blue', '藍焰', 300], ['blaze', 'green', '綠焰', 300], ['blaze', 'pink', '粉焰', 300], ['blaze', 'white', '聖光白焰', 450], ['blaze', 'black', '黑焰', 500], ['blaze', 'rainbow', '彩虹火焰', 900],
  ['bolt', 'purple', '紫色雷電', 0], ['bolt', 'yellow', '黃色雷電', 300], ['bolt', 'blue', '藍色雷電', 300], ['bolt', 'green', '綠色雷電', 300], ['bolt', 'red', '紅色雷電', 350], ['bolt', 'rainbow', '彩虹雷電', 800],
  ['aura', 'none', '不用特效', 0], ['aura', 'bubble', '泡泡', 800], ['aura', 'spark', '閃電纏身', 1000], ['aura', 'ember', '魔王餘燼', 0, ['devil', 1]], ['aura', 'stars', '獨角獸星塵', 0, ['unic', 1]],
  ['loot', 'pink', '粉紅金幣', 0], ['loot', 'shell', '貝殼', 300], ['loot', 'cash', '鈔票', 350], ['loot', 'crystal', '水晶', 450], ['loot', 'jewel', '紫寶石', 600]];
const won = l => !l[4] || (Save.d[l[4][0]] || 0) >= l[4][1], prize = (k, n) => LOOKS.find(l => l[4] && l[4][0] === k && l[4][1] === n)?.[2]; // 成就送的外觀
const SLOTS = { look: [['horn', '角'], ['hat', '帽子'], ['tail', '尾巴'], ['claw', '爪子與鞋子'], ['aura', '特效（開始遊戲才會出現）']], foe: [['ghat', '頭飾'], ['gfit', '服裝'], ['gear', '臉部配件'], ['garm', '手持物品']], pow: [['jet', '衝刺造型'], ['blaze', '火焰造型'], ['bolt', '護盾造型'], ['loot', '寶石金幣造型']] }, isPow = s => SLOTS.pow.some(q => q[0] === s), isFoe = s => s === 'gskin' || SLOTS.foe.some(q => q[0] === s);
function showoff(c, s, wear) { // 能力造型預覽：龍正在用這項能力
  const o = { t: .13, ph: 0, look: wear, flap: s === 'jet' ? -1.5 : -.3, jaw: s === 'blaze' ? 1 : .1, air: s === 'jet', rocket: s === 'jet', mood: s === 'blaze' ? 'fury' : s === 'jet' ? 'joy' : '' };
  if (s === 'blaze') { c.translate(-52, 4); c.scale(.86, .86); } if (s === 'loot') { c.translate(-54, 4); c.scale(.86, .86); } dragon(c, o); if (s === 'loot') for (let i = 0; i < 6; i++) { c.save(); c.translate(126 + i % 3 * 36, -34 + (i / 3 | 0) * 38); c.scale(1.15, 1.15); coin(c, 0, 0, [0, .25, .12, .3, 0, .2][i], wear.loot); c.restore(); } if (s === 'bolt') { shield(c, .03, wear.bolt); shield(c, .45, wear.bolt); } if (s === 'blaze') for (let i = 6; i >= 0; i--) for (const q of [0, 1]) fireball(c, { x: 100 + i * 16, y: -18 + i * i * 1.1, r: 7 + i * 2.2, t: i * .09 }, wear.blaze, q);
}
function troop(c, w, h, wear) { // 敵人預覽：一般、背包、背炸藥的大哥布林
  c.fillStyle = '#93a8a4'; c.fillRect(0, 0, w, h); c.fillStyle = '#b4c4c0'; c.fillRect(0, h * .8, w, h * .2); const q = h / 260; for (const [x, s, o] of [[.24, 3.3, { spear: true }], [.49, 3.3, { pack: true }], [.75, 2.35, { big: true }]]) { c.save(); c.translate(w * x, h * .88); c.scale(s * q, s * q); goblin(c, { x: 0, y: 0, s: .7, ...o }, 0, wear); c.restore(); }
}
const DEN = [['fern', '蕨類', 80], ['mushroom', '蘑菇', 100], ['torch', '火把', 100], ['tulip', '鬱金香', 150], ['campfire', '營火', 200], ['rug', '龍床毯', 200], ['crystal', '藍水晶', 300], ['chest', '寶箱', 350], ['ruby', '紅水晶', 400], ['banner', '哥布林戰旗', 500], ['statue', '哥布林石像', 700], ['throne', '龍王座', 900],
  ['daisy', '小白花', 80], ['cactus', '仙人掌盆栽', 120], ['pumpkin', '南瓜燈', 150], ['glowcap', '發光蘑菇', 200], ['cake', '生日蛋糕', 200], ['bigteddy', '大泰迪熊', 250], ['nest', '龍蛋窩', 300], ['cauldron', '女巫大鍋', 300], ['bookshelf', '書櫃', 350], ['pond', '錦鯉池', 400], ['xmas', '聖誕樹', 400], ['swordrock', '石中劍', 450], ['armorset', '騎士鎧甲架', 500], ['hoard', '寶藏山', 1000],
  ['web', '蜘蛛網', 80], ['bats', '蝙蝠群', 150], ['pennant', '彩旗串', 150], ['lantern', '吊燈籠', 200], ['skullwall', '骷髏壁燈', 250], ['painting', '龍的畫像', 300], ['window', '月光圓窗', 350], ['crest', '盾牌與雙劍', 400]];
const MIS = [['m', '累積飛奔 3000 m', 3000], ['gob', '壓扁 60 隻哥布林', 60], ['smash', '撞毀 300 塊建材', 300], ['coin', '撿 300 枚金幣', 300], ['fire', '噴火 4 次', 4], ['boom', '引爆 12 個炸藥桶', 12]], PAY = 100;
// 任務一天換兩批：手機時間 0 點和 12 點。連續兩批的三項任務完全不同
const shift = (d = new Date()) => d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate() + (d.getHours() < 12 ? 'a' : 'b');
function today() { const d = new Date(), k = shift(d); if (Save.d.day !== k) { Save.d.day = k; Save.d.prog = {}; Save.d.paid = {}; } const n = Math.floor((d - d.getTimezoneOffset() * 6e4) / 432e5); return [0, 1, 2].map(i => MIS[(n + i * 2) % 6]); }
const lv = k => Math.min(Save.d.up[k] || 0, upMax(UPS.find(u => u.id === k))), dotted = () => !Save.d.nodot && (Save.d.tix || 0) >= SPIN, // 等級超過上限只算到上限，存檔裡的數字不改
   pots = () => Save.d.pot ?? 1, num = n => n.toLocaleString('en-US');

/* ---------- 畫面尺寸：橫向與原作同高，直向與原作同寬 ---------- */
let S = 1, CX = 240, VW = 960, VH = 480, GY = 400, CEIL = 360, PW, PH;
function size() {
  const r = Math.min(devicePixelRatio || 1, size.cap || 2); PW = innerWidth; PH = innerHeight; cv.width = PW * r; cv.height = PH * r; size.r = r;
  S = PH > PW ? PW / 760 : PH / 480; VW = PW / S; VH = PH / S; CX = Math.max(VW * .25, 222); GY = PH > PW ? Math.min(VH * .65, 960) : VH - 82; CEIL = Math.min(GY - (PH > PW ? 96 : 44), PH > PW ? 580 : 500); // CX 是龍離左邊的距離，要容得下最長的尾巴裝飾
  document.body.style.setProperty('--gy', GY * S + 'px'); document.body.style.setProperty('--sky', Math.max(0, (GY - CEIL) * S - 40) + 'px');
}
addEventListener('resize', size); size();

/* ---------- 一局的狀態 ---------- */
let mode = 'home', G = null, T = 0, hold = false, tut = !Save.d.far;
const engine = Engine.create(); engine.gravity.y = 1.05;
const ground = Bodies.rectangle(0, 100, 6000, 200, { isStatic: true, friction: .9 });
let wakeQ = [], boomQ = [];
Events.on(engine, 'collisionStart', e => {
  for (const { bodyA: a, bodyB: b } of e.pairs) for (const [p, q] of [[a, b], [b, a]]) {
    if (p.grp && !p.grp.awake && q.speed > 2.5) wakeQ.push(p.grp);
    if (p.fuse && q === ground) boomQ.push(p); else if (p.mat === 'barrel' && !p.fuse && p.grp.awake && Math.hypot(p.velocity.x - q.velocity.x, p.velocity.y - q.velocity.y) > 9.5) boomQ.push(p);
  }
});
const DASH = 1000, DASHM = 500, OFFER = 6; // 開局衝刺：價格、衝到幾公尺、按鈕停留幾秒
const HEAVEN = 29; // 彩蛋：沒落地連拍這麼多下（強壯翅膀滿級才夠），又頂到雲層，就進入天堂，維持到這局結束
function start() {
  gobLook(); holy = false;
  Composite.clear(engine.world, false); Composite.add(engine.world, ground); wakeQ = []; boomQ = [];
  G = { sky: skyNow(), x: -40, y: -38, vy: 0, v: 340, air: false, held: 0, stam: 1, rage: 0, fire: 0, fireMax: 1, rocket: 0, magnet: 0, shield: 0, gem: 0, grace: 0, hp: 3 + lv('hp'), beat: 0, jaw: 1, flap: 0, fold: 0, ph: 0, vh: [], dead: 0, rot: 0, shake: 0, red: 0, white: 0, freeze: 0, rise: 0, ouch: 0, dash: 0, offer: OFFER, armed: false, roar: 0, wave: null, pts: 0, mult: 1, ring: 0, t: 0, coins: 0, gobs: 0, smash: 0, fires: 0, booms: 0, lives: 3,
    next: 900, nextEgg: rnd(8, 12), blocks: [], gob: [], hang: [], coinsA: [], eggs: [], balls: [], parts: [], pops: [], warned: 0, tk: null, tix: 0, shard: 0, hurts: 0, treat: 0, hm: 0, picks: 0, news: [], from: 0, safe: 0, flaps: 0, gate: 0, bright: 0, prep: null };
  for (let i = 0; i < 5; i++) addGob(230 + i * 70, { pack: i % 2 === 0 });
  hudSeen = {}; hold = false; mode = 'run'; show('hud'); Snd.init(); Snd.music = 'run'; Snd.play('roar'); $('hint').classList.add('on'); offer();
}
function offer() { // 開局衝刺按鈕：錢不夠就變灰，也不擋點擊；第一次點只是詢問，再點一次才扣錢
  const poor = Save.d.coins < DASH, c = $('dashC').getContext('2d'); $('dash').hidden = false; $('hud').classList.add('sale'); $('dash').disabled = poor; $('dash').classList.remove('arm'); $('dashP').textContent = num(DASH); $('dashL').textContent = '開局衝刺';
  c.setTransform(2, 0, 0, 2, 0, 0); c.clearRect(0, 0, 96, 60); c.translate(46, 31); shapeC(c, '#6b4a30', c => c.rect(-32, -27, 4, 54), INK, 1.2); shapeC(c, '#2f8f3a', poly(-28, -25, 27, -12, 12, 16, -28, 12), INK, 1.4); c.translate(4, 0); c.scale(1.15, 1.15); icon(c, 'rocket', 0);
}
function unoffer() { if (!$('dash').hidden) { $('dash').hidden = true; $('hud').classList.remove('sale'); } if (G) G.offer = 0; }
function dash() {
  if (mode !== 'run' || G.dead || !(G.offer > 0) || Save.d.coins < DASH) return;
  if (!G.armed) { G.armed = true; G.offer = Math.max(G.offer, 3); $('dash').classList.add('arm'); $('dashL').textContent = '再點一次購買'; return; }
  Save.d.coins -= DASH; Save.write(); unoffer(); G.rush = true; devil(); G.dash = DASHM * M; G.rocket = .3; G.white = .7; G.shake = 10; Snd.play('power'); tip(`衝刺到 ${DASHM} m！`, 1.6); G.roar = 1.1;
}
let tipT = 0; function tip(s, sec = 2) { $('tip').textContent = s; $('tip').style.opacity = 1; tipT = sec; unhint(); }
function unhint() { $('hint').classList.remove('on'); } // 開局提示：第一次拍翅膀、出現別的提示或過 5 秒就淡出

/* ---------- 關卡產生 ---------- */
function addGob(x, o = {}) { const q = { x, y: 0, vy: 0, vx: o.big ? 22 : rnd(35, 95), st: 'run', s: Math.random() * 9, idle: Math.random() < .5, see: rnd(.6, .95), pack: Math.random() < .4, ...o }; q.spear = !q.pack && !q.big && Math.random() < .5; G.gob.push(q); return q; }
let dry = null;
function build(x, list, gobs = []) {
  if (dry) { for (const [m, , , w, h] of list) dry.add(m + '|' + w + '|' + h); return; }
  const grp = { awake: false, bodies: [], gobs: [] };
  for (const [mat, bx, by, w, h] of list) {
    const o = { friction: .75, restitution: .05, density: /stone|brick|arch|window|tile|cup|quart/.test(mat) ? .0026 : .0012 };
    const tri = mat === 'roof' || mat === 'spire', b = tri ? Bodies.trapezoid(x + bx, -by - h / 3, w, h, 1, o) : Bodies.rectangle(x + bx, -by - h / 2, w, h, o);
    Object.assign(b, { mat, w, h, oy: tri ? -h / 6 : 0, grp, burn: 0 }); Body.setStatic(b, true); grp.bodies.push(b); G.blocks.push(b); Composite.add(engine.world, b);
  }
  for (const [gx, gy] of gobs) grp.gobs.push(addGob(x + gx, { y: -gy, st: 'stand', pack: false }));
}
const C = (x, y) => G.coinsA.push({ x, y: -y });
const dia = (x, y) => { C(x - 24, y); C(x + 24, y); C(x, y - 24); C(x, y + 24); };
const post = (m, xs, y, h, w = 14) => xs.map(q => [m, q, y, w, h]);
const PLANS = {
  watch(x) { build(x, [...post('wood', [-36, 36], 0, 118), ['dark', 0, 118, 92, 9], ...post('wood', [-36, 36], 127, 62), ['roof', 0, 189, 110, 34], ['crate', 0, 0, 32, 32], ['crate', 0, 32, 32, 32]], [[0, 127]]); dia(x, 262); return 120; },
  marble(x) { build(x, [...post('stone', [-38, 38], 0, 84, 12), ['stone', 0, 84, 96, 9], ...post('stone', [-38, 38], 93, 78, 12), ['stone', 0, 171, 96, 9], ...post('stone', [-38, 38], 180, 72, 12), ['roof', 0, 252, 112, 34], ['barrel', 0, 180, 32, 38], ['window', 0, 93, 28, 28]], [[0, 121]]); for (const q of [-13, 13]) { C(x + q, 24); C(x + q, 52); } return 120; },
  brick(x) { const l = []; for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) l.push(['brick', i * 46 - 46, j * 23, 45, 23]); l.push(...post('brick', [-46, 46], 92, 46, 30), ...post('wood', [-14, 14], 92, 50, 11), ['roof', 0, 142, 128, 38]); build(x, l, [[0, 92]]); dia(x + 130, 190); return 150; },
  pillars(x) { const l = [], q = Math.random() * 3 | 0; for (let k = 0; k < 3; k++) { const X = (k - 1) * 92; for (let i = 0; i < 4; i++) l.push(['crate', X, i * 32, 32, 32]); l.push(['wood', X, 128, 52, 9], ...post('dark', [X - 20, X + 20], 137, 66, 8), ['wood', X, 203, 54, 9]); if (k === q) l.push(['barrel', X, 137, 32, 38]); C(X + x - 14, 230); C(X + x + 14, 230); } build(x + 90, l, [0, 1, 2].filter(k => k !== q).map(k => [(k - 1) * 92, 137])); G.coinsA.slice(-6).forEach(c => c.x += 90); return 270; },
  castle(x) { const l = []; for (const X of [-92, 0, 92]) { const h = X ? 36 : 72; for (let y = 0; y < h; y += 24) l.push(['stone', X - 33, y, 22, 24], ['stone', X + 33, y, 22, 24]); l.push(['arch', X, h, 90, 28], ['spire', X - 28, h + 28, 32, 30], ['spire', X + 28, h + 28, 32, 30], ['crate', X, 0, 30, 30]); } l.splice(l.findIndex(b => b[0] === 'crate' && b[1] === 0) + 1, 0, ['crate', 0, 30, 30, 30]); build(x + 60, l, [[0, 100]]); for (const X of [-92, 92]) C(x + 60 + X, 96); for (let i = 0; i < 6; i++) C(x - 20 + i * 34, 170 + i * 20); return 280; },
  steps(x) { const l = [['crate', -84, 0, 32, 32], ['crate', 0, 0, 32, 32], ['crate', 0, 32, 32, 32], ['crate', 84, 0, 32, 32], ['crate', 84, 32, 32, 32], ['barrel', 84, 64, 32, 38]]; build(x + 60, l); for (let i = 0; i < 6; i++) C(x - 24 + i * 34, 60 + i * 24); return 200; },
  pole(x) { build(x, [['wood', 0, 0, 14, 104], ['wood', 0, 104, 14, 104], ['crate', 0, 208, 28, 28], ['barrel', 0, 236, 32, 38]]); for (let i = 0; i < 6; i++) { C(x - 24, 36 + i * 34); C(x + 24, 36 + i * 34); } return 80; },
  gate(x) { const l = [...post('wood', [-82, 82], 0, 116)]; for (const s of [-1, 1]) for (let j = 0; j < 2; j++) l.push(['stone', s * 58, j * 24, 26, 24]); l.push(['wood', 0, 116, 192, 13], ...post('stone', [-46, 46], 129, 58, 24), ['wood', 0, 187, 124, 12], ['spire', -46, 199, 34, 32], ['spire', 46, 199, 34, 32], ['spire', -80, 129, 34, 32], ['spire', 80, 129, 34, 32], ['barrel', 0, 199, 32, 38]); build(x + 40, l, [[0, 129]]); for (let i = 0; i < 4; i++) { C(x + 40 - 45 + i * 30, 96); C(x + 40 - 45 + i * 30, 68); } return 240; },
  shrine(x) { build(x, [['stone', -28, 0, 22, 24], ['stone', 28, 0, 22, 24], ['arch', 0, 24, 82, 28], ['crate', 0, 0, 26, 23], ...post('stone', [-27, 27], 52, 38, 13), [pick(['roof', 'dome']), 0, 90, 90, 32]], [[0, 52]]); for (const q of [-26, 0, 26]) C(x + q, 144 - Math.abs(q) * .4); return 110; },
  bench(x) { build(x + 50, [...post('crate', [-80, -16], 0, 32, 32), ['wood', -48, 32, 110, 12], ...post('wood', [-80, -16], 44, 40, 26), ['roof', -48, 84, 120, 34], ...post('crate', [50, 118], 0, 32, 32), ['wood', 84, 32, 108, 12], ['barrel', 84, 44, 32, 38]], [[-48, 44]]); dia(x + 134, 150); return 250; },
  table(x) { build(x, [...post('wood', [-32, 32], 0, 108), ['wood', 0, 108, 112, 13], ...post('crate', [-32, 32], 121, 30, 30), ...post('crate', [-32, 32], 151, 30, 30), ['roof', 0, 181, 108, 34]], [[0, 121]]); for (let i = 0; i < 3; i++) C(x, 28 + i * 32); return 120; },
  loft(x) { build(x + 30, [...post('wood', [-74, 74], 0, 96), ['brick', 0, 0, 44, 24], ['brick', 0, 24, 44, 24], ['brick', 0, 48, 44, 24], ['brick', 0, 72, 44, 24], ['wood', 0, 96, 172, 13], ['stone', -52, 109, 22, 52], ['stone', 52, 109, 22, 52], ['window', 0, 109, 34, 34], ['stone', 0, 161, 140, 11], ['dome', 0, 172, 84, 36]], [[-26, 109]]); for (const s of [-40, 40]) { C(x + 30 + s, 30); C(x + 30 + s, 62); } return 200; },
  spires(x) { const l = []; for (let k = 0; k < 3; k++) { const X = k * 96, h = k === 1 ? 90 : 78; l.push(['stone', X, 0, 26, 16], ['wood', X, 16, 13, h], ['stone', X, 16 + h, 26, 16], ['wood', X, 32 + h, 13, h], ['stone', X, 32 + 2 * h, 28, 20]); if (k === 1) l.push(['stone', X, 52 + 2 * h, 84, 9], ...post('stone', [X - 34, X + 34], 61 + 2 * h, 34, 12), ['roof', X, 95 + 2 * h, 104, 30]); else l.push(['spire', X, 52 + 2 * h, 34, 34]); if (k < 2) for (const y of [40, 70, 150, 180]) C(x + X + 48, y); } build(x, l, [[96, 241]]); return 270; },
  /* 以下樣式照兩支參考影片裡出現的建築重排 */
  keep(x) { const X = x + 110, l = [...post('stone', [-34, 34], 0, 74, 20), ...post('wood', [-14, 14], 0, 58, 12), ['wood', 0, 58, 44, 12], ['arch', 0, 74, 90, 28], ['tile', 0, 102, 62, 32], ...post('window', [-20, 0, 20], 134, 22, 20), ['stone', 0, 156, 78, 12], ...post('stone', [-30, 0, 30], 168, 13, 16), ['quartl', -58, 24, 28, 40], ['quartr', 58, 24, 28, 40], ['stone', -58, 0, 28, 24], ['stone', 58, 0, 28, 24]]; for (const s of [-1, 1]) l.push(['stone', s * 96, 0, 26, 40], ['stone', s * 96, 40, 20, 38], ['stone', s * 96, 78, 42, 10], ...post('stone', [s * 96 - 15, s * 96 + 15], 88, 12, 11)); build(X, l, [[-96, 88], [96, 88], [0, 168]]); for (const q of [-28, 0, 28]) C(X + q, 226); for (const s of [-1, 1]) { C(X + s * 96 - 13, 136); C(X + s * 96 + 13, 136); } return 250; },
  chapel(x) { const X = x + 60; build(X, [...post('tile', [-58, 0, 58], 0, 48, 30), ['wood', 0, 48, 184, 12], ...post('stone', [-32, 32], 60, 32, 24), ['quartl', -57, 60, 26, 30], ['quartr', 57, 60, 26, 30], ['arch', 0, 92, 88, 32], ...post('stone', [-32, 32], 124, 38, 22), ['roof', 0, 162, 106, 34]], [[0, 124]]); for (const q of [-29, 29]) { C(X + q, 18); C(X + q, 40); } C(X, 74); C(X, 100); for (const q of [-30, 0, 30]) C(X + q, 214 - Math.abs(q) * .5); return 190; },
  kiosk(x) { for (const [k, X] of [x, x + 170].entries()) { build(X, [...post('wood', [-25, 25], 0, 26, 26), ...post('stone', [-27, 27], 26, 64, 13), ['stone', 0, 90, 82, 12], ...post('wood', [-25, 25], 102, 48, 24), ['roof', 0, 150, 96, 32]], [[0, 102]]); for (const y of [36, 64]) C(X, y); if (!k) balloonAt(X + 85, 235); C(X - 22, 200); C(X + 22, 200); } return 290; },
  portal(x) { const X = x + 50; build(X, [...post('wood', [-56, 56], 0, 96, 14), ...post('wood', [-56, 56], 96, 96, 14), ['dark', 0, 192, 156, 9], ['crate', -14, 201, 28, 24], ['crate', 14, 201, 28, 24], ...post('wood', [-36, 36], 201, 50, 13), ['roof', 0, 251, 96, 28]], [[0, 225]]); balloonAt(X, 92); for (let i = 0; i < 5; i++) { C(X - 80, 50 + i * 30); C(X + 80, 50 + i * 30); } return 180; },
  silo(x) { const X = x + 40, l = []; for (let j = 0; j < 5; j++) l.push(['crate', -44, j * 30, 28, 30], ['crate', 44, j * 30, 28, 30]); l.push(['wood', 0, 0, 12, 72], ['window', 0, 72, 24, 22], ['wood', 0, 94, 12, 56], ['wood', 0, 150, 120, 11], ...post('tile', [-34, 34], 161, 34, 18), ['arch', 0, 195, 92, 30], ['roof', 0, 225, 78, 26]); build(X, l, [[0, 161]]); for (const y of [28, 56, 100, 128]) { C(X - 20, y); C(X + 20, y); } return 150; },
  scaffold(x) { const X = x + 20; build(X, [...post('stone', [-42, 42], 0, 100, 9), ...post('stone', [-42, 42], 100, 60, 9), ['dark', 0, 160, 94, 9], ...post('crate', [-20, 20], 169, 24, 24), ...post('stone', [-43, 43], 169, 40, 8), ['dark', 0, 209, 96, 9], ['barrel', -22, 218, 32, 38], ['barrel', 22, 218, 32, 38]]); for (let i = 0; i < 6; i++) C(X + (i % 2 ? 14 : -14), 22 + i * 24); return 130; },
  annex(x) { const X = x + 20, l = [...post('wood', [-36, 36], 0, 24, 24), ...post('wood', [-36, 36], 24, 62, 13)]; for (let j = 0; j < 4; j++) l.push(['brick', 0, j * 21.5, 30, 21.5]); l.push(['wood', 0, 86, 100, 12], ...post('wood', [-38, 38], 98, 92, 13), ['wood', 0, 190, 100, 12], ['spire', -34, 202, 28, 28], ['spire', 34, 202, 28, 28], ['barrel', 0, 202, 32, 38], ['wood', 128, 0, 24, 24], ...post('wood', [128], 24, 20, 14), ['brick', 86, 0, 26, 22], ['brick', 86, 22, 26, 22], ['wood', 98, 44, 92, 11]); build(X, l, [[104, 55]]); for (const y of [122, 146, 170]) { C(X - 13, y); C(X + 13, y); } return 200; },
  village(x) { for (const [i, X] of [x, x + 120, x + 240].entries()) { const h = i === 1 ? 92 : 46; build(X, [...post('wood', [-27, 27], 0, h, 13), ['wood', 0, h, 88, 11], ...(i === 1 ? [...post('crate', [-26, 0, 26], h + 11, 24, 26), ...post('wood', [-24, 24], h + 35, 44, 13), ['roof', 0, h + 79, 78, 28]] : [...post('crate', [-29, 29], h + 11, 27, 27), ...post('crate', [-29, 29], h + 38, 22, 27), ['roof', 0, h + 60, 98, 30]])], [[0, i === 1 ? h + 35 : h + 11]]); for (const q of [-24, 0, 24]) C(X + q, h + 126 - Math.abs(q) * .5); if (i === 1) dia(X, 48); } return 320; },
  totem(x) { const X = x + 30, l = []; [[104, 0], [80, 18], [56, 36]].forEach(([w, y]) => l.push(['stone', -w / 4, y, w / 2, 18], ['stone', w / 4, y, w / 2, 18])); l.push(['stone', 0, 54, 34, 14], ['stone', 0, 68, 66, 10], ['stone', 0, 78, 16, 40], ...post('window', [-26, 26], 88, 32, 32), ['stone', 0, 120, 96, 9], ['quartr', -34, 129, 26, 26], ['quartl', 34, 129, 26, 26]); build(X, l, [[0, 129]]); build(X + 106, [['stone', 0, 0, 13, 86], ['stone', 0, 86, 32, 12], ['barrel', 0, 98, 32, 38]]); for (const q of [-24, 0, 24]) C(X + q, 196 - Math.abs(q) * .5); return 210; },
  ziggurat(x) { const X = x + 60, l = [...post('stone', [-66, 0, 66], 0, 28, 24), ['wood', 0, 28, 170, 12], ...post('wood', [-50, -17, 17, 50], 40, 22, 26)]; for (let j = 0; j < 2; j++) for (let i = 0; i < 3; i++) l.push(['brick', i * 40 - 40, 62 + j * 22, 40, 22]); l.push(['wood', 0, 106, 96, 11], ...post('stone', [0], 117, 20, 26), ['stone', 0, 137, 26, 20], ...post('wood', [-27, 27], 117, 78, 13), ['roof', 0, 195, 88, 30]); build(X, l, [[0, 157]]); for (const s of [-1, 1]) for (const y of [128, 154, 180]) C(X + s * 50, y); return 190; },
  cathedral(x) { const X = x + 90, l = [...post('tile', [-96, -48, 0, 48, 96], 0, 20, 20), ['stone', -60, 20, 118, 10], ['stone', 60, 20, 118, 10], ['quartl', -100, 30, 28, 26], ['quartr', 100, 30, 28, 26], ...post('tile', [-66, 66], 30, 34, 34), ['stone', 0, 64, 170, 10], ...post('tile', [-30, 30], 74, 48, 30), ...post('window', [-30, 30], 122, 30, 30), ...post('spire', [-30, 30], 152, 36, 34)]; build(X, l, [[0, 74], [-68, 74], [68, 74]]); for (const q of [-28, 0, 28]) C(X + q, 46); dia(X, 214); return 230; },
  mast(x) { const X = x + 100, l = [...post('wood', [-12, 0, 12], 0, 84, 12), ...post('wood', [-54, 54], 0, 84, 13), ['stone', 0, 84, 132, 9], ...post('wood', [-54, 54], 93, 20, 22), ['wood', 0, 93, 12, 84], ['wood', 0, 177, 24, 18], ['barrel', 0, 195, 32, 38]]; for (const s of [-1, 1]) l.push(['wood', s * 122, 0, 13, 40], ['wood', s * 96, 40, 76, 11], ['crate', s * 86, 0, 26, 24]); build(X, l, [[-54, 113], [54, 113]]); for (const s of [-1, 1]) for (const y of [26, 52, 108, 134]) C(X + s * 32, y); return 250; },
  hourglass(x) { const X = x + 20; build(X, [...post('stone', [-32, 32], 0, 14, 26), ['arch', 0, 14, 90, 24], ...post('wood', [-33, 33], 38, 24, 24), ...post('stone', [-33, 33], 62, 48, 13), ...post('wood', [-33, 33], 110, 24, 24), ['arch', 0, 134, 90, 28], ['quartr', -32, 162, 24, 22], ['quartl', 32, 162, 24, 22], ['barrel', 0, 38, 32, 38]], [[0, 162]]); for (const q of [-14, 14]) C(X + q, 104); for (const q of [-28, 0, 28]) C(X + q, 222); return 130; },
  highrise(x) { const X = x + 30, l = []; for (let j = 0; j < 3; j++) l.push(...post('stone', [-22, 22], j * 77, 68, 9), ['stone', 0, j * 77 + 68, 74, 9]); l.push(['dome', 0, 231, 56, 32], ['barrel', 0, 0, 32, 38]); build(X, l, [[-30, 77], [-30, 154]]); for (const y of [58, 98, 124, 176, 202]) C(X, y); return 120; },
  shelves(x) { const X = x + 50, l = []; for (let j = 0; j < 3; j++) l.push(...post('slab', [-72, -20], j * 56, 47, 12), ['slab', -46, j * 56 + 47, 72, 9]); for (let j = 0; j < 2; j++) l.push(...post('slab', [24, 76], j * 82, 72, 12), ['slab', 50, j * 82 + 72, 72, 10]); l.push(['barrel', -46, 0, 32, 38], ['barrel', 50, 82, 32, 38], ['crate', 50, 0, 26, 26], ['crate', 50, 26, 26, 26], ...post('wood', [-66, -26], 168, 44, 12), ['wood', -46, 212, 66, 11]); build(X, l, [[-46, 112], [-46, 223]]); for (const y of [30, 60, 90, 120]) C(X + 2, y); C(X + 38, 190); C(X + 62, 190); return 190; },
  fort(x) { const X = x + 80, l = []; for (let j = 0; j < 2; j++) for (let i = 0; i < 5; i++) l.push(['brick', i * 46 - 92, j * 22, 46, 22]); for (let j = 0; j < 4; j++) l.push(['brick', 92, 44 + j * 20, 46, 20]); l.push(['barrel', 92, 124, 32, 38], ...post('wood', [-104, -56], 44, 38, 12), ['wood', -80, 82, 70, 9], ['crate', -80, 44, 22, 22], ...post('wood', [-14, 40], 44, 74, 13), ['wood', 13, 118, 78, 9], ...post('wood', [-12, 38], 127, 44, 12), ['roof', 13, 171, 86, 30], ['crate', 13, 44, 26, 26], ['crate', 13, 70, 26, 26]); build(X, l, [[-80, 91], [13, 127]]); for (const q of [-14, 14]) C(X - 80 + q, 142); for (const q of [-24, 0, 24]) C(X + 13 + q, 220 - Math.abs(q) * .5); return 230; },
  lookout(x) { const X = x + 110, l = []; for (let j = 0; j < 6; j++) l.push(['brick', 0, j * 22, 28, 22]); l.push(['wood', 0, 132, 74, 12], ...post('wood', [-27, 27], 144, 16, 18), ['brick', 0, 144, 28, 22], ['wood', 0, 166, 86, 11], ...post('wood', [-28, 28], 177, 48, 12), ['roof', 0, 225, 86, 28], ['barrel', 0, 177, 32, 38]); build(X, l); for (const s of [-1, 1]) build(X + s * 106, [...post('brick', [-22, 22], 0, 22, 26), ['wood', 0, 22, 82, 10], ...post('wood', [-26, 26], 32, 44, 12), ['roof', 0, 76, 90, 28]], [[0, 32]]); for (const s of [-1, 1]) for (const y of [42, 70, 98]) C(X + s * 34, y); return 270; },
  wall(x) { const l = []; for (let j = 0; j < 5; j++) for (let i = 0; i < 2; i++) l.push(['brick', i * 40 - 20, j * 22, 40, 22]); l.push(['barrel', 6, 110, 32, 38]); build(x, l); const X = x + 130; build(X, [...post('wood', [-30, 30], 0, 78, 13), ['dark', 0, 78, 84, 9], ...post('wood', [-30, 30], 87, 48, 13), ['roof', 0, 135, 90, 30], ['crate', 0, 0, 28, 28]], [[0, 87]]); for (const q of [-24, 0, 24]) C(X + q, 186 - Math.abs(q) * .5); C(x + 56, 150); C(x + 80, 130); return 210; },
  crane(x) { const X = x + 10; build(X, [['wood', 0, 0, 14, 76], ['wood', 0, 76, 14, 76], ['wood', 0, 152, 60, 11], ...post('stone', [-20, 20], 163, 38, 10), ['dome', 0, 201, 60, 28], ['crate', -26, 0, 28, 28], ['crate', -26, 28, 28, 28], ['wood', 96, 0, 13, 56], ['wood', 55, 56, 96, 11], ['dark', 55, 0, 9, 56]], [[0, 163]]); balloonAt(X + 62, 118); for (const q of [30, 78]) C(X + q, 28); for (let i = 0; i < 5; i++) C(X + 34 + i * 30, 190 - i * 18); return 190; },
  altar(x) { const X = x + 50, l = [...post('tile', [-30, 30], 0, 64, 32), ['wood', 0, 64, 130, 11], ['quartl', -46, 75, 26, 24], ['quartr', 46, 75, 26, 24], ...post('stone', [-22, 22], 75, 68, 13), ['stone', 0, 75, 28, 18], ['wood', 0, 143, 150, 12], ['barrel', -56, 155, 32, 38], ...post('window', [-15, 15], 155, 30, 30), ['dome', 0, 185, 68, 32], ['barrel', 74, 0, 32, 38]]; build(X, l, [[0, 93]]); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) C(X + s * (62 + i * 22), 126 - i * 24); return 180; },
  picket(x) { const l = []; for (let k = 0; k < 4; k++) { const X = k * 58; l.push(['wood', X, 0, 28, 18], ['stone', X, 18, 12, 58], ['spire', X, 76, 30, 34]); } l.push(['barrel', 29, 0, 28, 38], ['barrel', 145, 0, 28, 38]); build(x, l); for (let k = 0; k < 4; k++) C(x + k * 58, 134); dia(x + 87, 196); return 230; },
  cradle(x) { const X = x + 30, l = [...post('wood', [-40, 40], 0, 22, 26), ['tile', 0, 22, 108, 32], ...post('wood', [-38, 38], 54, 46, 13), ['stone', 0, 100, 104, 10], ...post('wood', [-18, 18], 110, 18, 28), ['tile', 0, 128, 62, 32], ...post('wood', [-18, 18], 160, 16, 28), ['barrel', 0, 176, 32, 38]]; build(X, l, [[0, 54]]); for (const s of [-1, 1]) for (const y of [36, 64, 92]) C(X + s * 68, y); return 160; }
};
const EASY = ['watch', 'shrine', 'table', 'steps', 'brick', 'castle', 'keep', 'chapel', 'silo', 'village', 'ziggurat', 'cathedral'], ALL = Object.keys(PLANS);
function coins(x) {
  const k = Math.random() * 5 | 0, h = rnd(90, CEIL * .62);
  if (k === 0) { dia(x + 30, h); dia(x + 120, h + 50); return 170; }
  if (k === 1) { for (let i = 0; i < 6; i++) C(x + i * 34, h); return 210; }
  if (k === 2) { for (let i = 0; i < 9; i++) C(x + i * 34, 70 + i * 24); return 310; }
  if (k === 3) { for (let i = 0; i < 4; i++) { C(x, 50 + i * 34); C(x + 150, 110 + i * 34); } return 170; }
  for (let i = 0; i < 9; i++) C(x + i * 32, h + Math.sin(i / 8 * Math.PI) * 70); return 290;
}
let lastPlan = []; // 最近蓋過的，避免太快重複
function spawn() {
  const m = G.x / M, hard = Math.min(1, m / 2500);
  while (G.next < G.x + VW + 400) {
    const x = G.next, r = Math.random(); let w;
    if (r < .66) { let p; do p = pick(m < 220 ? EASY : ALL); while (lastPlan.includes(p)); lastPlan = [p, ...lastPlan].slice(0, 7); w = PLANS[p](x + 60) + 50; if (Math.random() < .3 + hard * .25 && m > 150) balloonAt(x + w + 50); }
    else if (r < .8) { w = coins(x); if (m > 100 && Math.random() < .5 + hard * .3) balloonAt(x + w * .5, rnd(90, 190)); }
    else if (r < .9 + (m < 200 ? .1 : 0)) { const n = 4 + (Math.random() * 5 | 0); for (let i = 0; i < n; i++) addGob(x + i * 34 + rnd(-8, 8)); w = n * 34; }
    else { addGob(x + 60, { big: true, pack: false }); dia(x + 60, 185); w = 130; if (hard > .5 && Math.random() < .4) balloonAt(x + 230, 230); }
    for (let q = x; q < x + w + 150; q += rnd(130, 290)) if (G.gob.length < 18 && Math.random() < .7) addGob(q);
    G.next += w + rnd(130, 270) * (1 - hard * .15) * (pace(m) / 340) ** 1.4; // 越快間距越長，保留反應時間
  }
}
function balloonAt(x, h = rnd(110, CEIL * .68)) { G.hang.push({ x, y: -h }); }

/* ---------- 破壞 ---------- */
const P = o => { if (G.parts.length < 150) G.parts.push({ vx: 0, vy: 0, r: 5, life: .6, t: 0, g: 0, a: 0, w: 0, ...o }); };
const star = (x, y, vx = 0) => P({ k: 'star', x: x + rnd(-14, 14), y: y + rnd(-14, 14), vx, vy: rnd(-30, 30), r: rnd(4, 9), life: rnd(.4, .8), w: rnd(-3, 3) });
function pop(x, y, s, c = '#ffd23a') { G.pops.push({ x, y, s, c, t: 0 }); }
function wake(grp) { if (grp.awake) return; grp.awake = true; for (const b of grp.bodies) if (!b.gone) { Body.setStatic(b, false); Body.setVelocity(b, { x: 0, y: 0 }); } for (const q of grp.gobs) if (q.st === 'stand') { q.st = 'fall'; q.vy = -90; } }
function drop(b) { b.gone = true; Composite.remove(engine.world, b); }
function charge(n) { if (G.fire <= 0 && !G.dead) G.rage = Math.min(100, G.rage + n * (1 + lv('rage') * .15)); }
function ring(n) { if (G.mult >= 3) { G.ring = Math.min(1, G.ring + n); return; } G.ring += n; if (G.ring >= 1) { G.ring = 0; G.mult++; pop(G.x + 60, G.y - 80, G.mult + 'x', '#e06bff'); Snd.play('power'); } }
function add(n) { G.pts += n * G.mult; }
const petOpen = k => PETFREE.includes(k) || !!Save.d.own['pet-' + k], petOn = () => { const k = Save.d.wear.pet; return PET[k] && petOpen(k) ? k : ''; }; // 帶著還沒解鎖的寵物（舊存檔、存檔碼）一律當成沒帶
const mate = k => petOn() === k, longer = () => mate('owl') ? PERK.owl : 1; // 寵物的攜帶效果，數值在 pets.js 的 PERK
function treat(n) { G.pts += n; G.treat += n; } // 寵物加分：不乘倍率
function shatter(b, burnt, quake) { // 建材碎成四片
  if (b.gone) return; drop(b); if (!b.hit) { b.hit = true; G.smash++; add(1); if (mate('golem') && G.smash % PERK.golem === 0) treat(1); charge(.12); ring(.012); } const k = burnt || b.burn > 0 ? BURNT : MAT[b.mat], c = Math.cos(b.angle), s = Math.sin(b.angle), v = b.w > b.h, n = b.w * b.h < 900 ? 3 : 4;
  for (let i = 0; i < n; i++) { const q = (i + .5) / n - .5, lx = v ? q * b.w : rnd(-.2, .2) * b.w, ly = v ? rnd(-.2, .2) * b.h : q * b.h; P({ k: 'shard', x: b.position.x + lx * c - ly * s, y: b.position.y + lx * s + ly * c, vx: quake ? rnd(-70, 150) : burnt ? rnd(-20, 160) : G.v * rnd(.35, 1.25), vy: quake ? rnd(-190, 60) : rnd(-330, 60), g: 950, a: b.angle, w: rnd(-9, 9), life: rnd(.9, 1.5), c: k[i % 2], e: k[2], sw: v ? b.w / n : Math.min(b.w, 22), sh: v ? Math.min(b.h, 22) : b.h / n, j: Math.random() }); }
}
function squash(q, burnt) {
  if (q.st === 'fly') return; q.st = 'fly'; q.vx = burnt ? rnd(60, 240) : G.v * rnd(.2, .8); q.vy = -rnd(170, 360); q.spin = rnd(-9, 9); q.rot = 0; q.burnt = burnt; G.gobs++; add(q.big ? 20 : 4); if (!q.big && mate('fox')) treat(PERK.fox); charge(q.big ? 3 : .8); ring(q.big ? .08 : .02); Snd.play('gob');
  if (q.pack) for (let i = 0; i < 3; i++) G.coinsA.push({ x: q.x + rnd(0, 30), y: q.y - 24, vx: G.v + rnd(-80, 140), vy: -rnd(180, 380) });
}
function boom(x, y) {
  G.booms++; add(8); G.shake = Math.max(G.shake, 13); Snd.play('boom');
  for (let i = 0; i < 22; i++) { const a = rnd(0, TAU), v = rnd(40, 380); P({ k: 'puff', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: rnd(9, 26), c: pick(['#ffe04a', '#ff8a1a', '#ff5a12', '#4a3a3a']), g: -80, life: rnd(.3, .75) }); }
  for (let i = 0; i < 6; i++) P({ k: 'shard', x, y, vx: rnd(-300, 380), vy: rnd(-480, -80), g: 950, w: rnd(-12, 12), life: 1.1, c: '#b8742f', e: '#5a2c0e', sw: 7, sh: 26, j: .3 });
  for (const b of G.blocks) if (!b.gone) { const dx = b.position.x - x, dy = b.position.y - y, d = Math.hypot(dx, dy); if (d < 150) { wake(b.grp); if (b.mat === 'barrel') { if (d > 1) boomQ.push(b); } else if (d < 75) shatter(b); else { const k = (1 - d / 150) * 14 + 2; Body.setVelocity(b, { x: dx / d * k, y: dy / d * k - 3 }); Body.setAngularVelocity(b, rnd(-.2, .2)); } } }
  for (const q of G.gob) if (q.st !== 'fly' && Math.hypot(q.x - x, q.y - 20 - y) < 125) squash(q, true);
  for (const b of G.hang) if (!b.gone && Math.hypot(b.x - x, b.y - y) < 110) { b.gone = true; (G.late ||= []).push({ t: .12, x: b.x, y: b.y }); }
}
function danger(x, y) { // 碰到炸藥桶
  boom(x, y); if (G.rocket > 0 || G.grace > 0 || G.shield > 0 || G.dead) return;
  const was = G.mult; G.mult = mate('ghost') && !G.hurts ? Math.max(1, was - 1) : 1; if (G.mult > 1) pop(G.x - 60, G.y - 90, `守住 ${G.mult}x`, '#bfe4ff'); G.ring = 0; G.red = 1; G.hp--; G.hurts++; unscathed(); G.from = G.x; G.ouch = 1.3;
  if (G.hp > 0) { G.grace = 1.6; G.vy = -330; G.air = true; G.v *= .6; if (G.hp === 1) tip('剩最後一顆心', 1.8); return; }
  G.dead = .001; G.vy = -420; hold = false; G.fire = 0; Snd.music = false;
}

/* ---------- 操作 ---------- */
function press() { if (mode !== 'run' || G.dead || G.rise > 0) return; hold = true; G.held = 0; unhint(); flap(); }
function flap() { // 點一下拍一次翅膀；按住會自動連拍
  if (G.rocket > 0 || G.stam < .02) return; G.stam = Math.max(0, G.stam - 1 / (14 + lv('fly') * 3)); G.vy = G.air ? -390 : -430; G.air = true; G.beat = .3; G.sinceFlap = 0; G.flaps++; Snd.play('flap');
  for (let i = 0; i < 3; i++) star(G.x - 50, G.y + 10, G.v * .3);
}
function ignite() { G.fire = G.fireMax = (5.5 + lv('fire') * .8) * (mate('phoenix') ? PERK.phoenix : 1); G.fires++; devil(); }
const EGG = { magnet: '金幣磁鐵', rocket: '衝刺', gem: '金幣升值', fire: '立刻噴火', shield: '雷電護盾', roar: '龍吼' };
const FREEZE = .8;
function roar() { // 龍吼：聲波掃過，畫面上的建築全部震碎，木桶失去支撐掉到地上才爆炸
  G.roar = .9; G.white = 1; G.shake = 20; G.grace = Math.max(G.grace, 1); G.wave = { x: G.x + 80, y: G.y - 30, r: 10, max: VW * 1.25 }; Snd.play('quake');
  const R = G.x + VW * .75 + 40; for (const b of G.blocks) if (!b.gone && b.bounds.min.x < R) { b.quake = Math.max(.02, (b.position.x - G.x - 80) / 1500 + rnd(0, .05)); if (b.mat === 'barrel') b.fuse = 1; }
  for (const b of G.hang) if (!b.gone && !b.fall && b.x < R) b.quake = Math.max(.02, (b.x - G.x - 80) / 1500); // 氣球也會被震破，木桶掉到地上才爆炸
}
const ENTER = .68, entry = d => CEIL * (Math.abs(d.y + CEIL * ENTER) < 140 ? .9 : ENTER); // 魔法卷軸從畫面外飛進來的高度（占雲層高度的比例）；龍剛好在那個高度時改走更高處，才不會一進來就被吃到
// 抽獎券：開局 TKFROM 秒後，任何一刻都可能從左上角或右上角飛出來（平均每 TKGAP 秒一次），隨機快速轉向亂竄；整趟只有 1 到 2 次會飛到龍的那一直排、短暫停一下，沒追到就飛走；一局最多得到 TKMAX 張
// 碰到的那一刻才決定是抽獎券還是寵物碎片，各一半；碎片一局最多 SHMAX 片，其中一種拿滿就給另一種，兩種都滿就不再飛出來
const TKFROM = 30, TKGAP = 16, TKMAX = 5, TKWAIT = [.75, 1.05], SPIN = 5, SHMAX = 5;
function flyTicket(d, dt, touch) {
  if (!d.tk) { if (d.t >= TKFROM && (d.tix < TKMAX || d.shard < SHMAX) && !d.dead && Math.random() < dt / TKGAP) { const h = CEIL * .95, turns = 8 + (Math.random() * 3 | 0), a = 3 + (Math.random() * (turns - 3) | 0), b = 3 + (Math.random() * (turns - 3) | 0); d.tk = { rx: d.y > -CEIL * .5 && Math.random() < .5 ? -CX - 30 : VW - CX + 30, y: -h, h, vx: 0, vy: 0, t: 0, n: 0, next: 0, turns, near: Math.abs(a - b) > 1 ? [a, b] : [a] }; } return; }
  const o = d.tk; o.t += dt; if (o.t > o.next) { // 靠近龍的那幾次一定在飛得到的高度，但離龍當下的位置至少 130，要自己追過去
    o.n++; const wait = o.near.includes(o.n), top = Math.min(330, CEIL * .72); o.bye = o.n > o.turns; o.next = o.t + (wait ? rnd(...TKWAIT) : o.n === 1 ? .8 : rnd(.4, .75)); o.tx = o.bye ? VW : wait ? rnd(25, 70) : rnd(200, Math.max(260, VW - CX - 70));
    if (o.n === 1) o.by = -CEIL * .82; else { let k = 0; do o.by = -rnd(50, wait ? top : CEIL * .8); while (wait && Math.abs(o.by - d.y) < 130 && ++k < 40); } }
  o.ty = o.by + Math.sin(o.t * 5) * 14; o.vx += ((o.tx - o.rx) * 34 - o.vx * 8) * dt; o.vy += ((o.ty - o.y) * 34 - o.vy * 8) * dt; const v = Math.hypot(o.vx, o.vy); if (v > 760) { o.vx *= 760 / v; o.vy *= 760 / v; } o.rx += o.vx * dt; o.y += o.vy * dt; o.x = d.x + o.rx;
  if (Math.random() < .6) star(o.x, o.y, d.v * .55);
  if (touch(o.x, o.y, 15)) { d.tk = null; if (d.shard < SHMAX && (d.tix >= TKMAX || Math.random() < .5)) { d.shard++; Save.d.shard = (Save.d.shard || 0) + 1; G.pops.push({ x: d.x + 130, y: d.y - 10, icon: 'shard', t: 0 }); tip(`寵物碎片（${d.shard}/${SHMAX}）`, 1.4); } else { d.tix++; Save.d.tix = (Save.d.tix || 0) + 1; tip(`抽獎券（${d.tix}/${TKMAX}）`, 1.4); } Save.write(); Snd.play('ticket'); for (let i = 0; i < 12; i++) star(o.x, o.y, rnd(0, d.v * 1.6)); } else if (o.bye && o.rx > VW - CX + 40) d.tk = null;
}
function hatch(o) {
  const k = o.k; G.white = .7; Snd.play('power'); G.pops.push({ x: G.x + 130, y: G.y - 10, icon: k, t: 0 }); tip(EGG[k], 1.3); for (let i = 0; i < 12; i++) star(o.x, o.y, rnd(0, G.v * 1.6));
  if (k === 'roar') { G.pops.pop(); G.white = 0; G.freeze = FREEZE; return; }
  if (k === 'magnet') G.magnet = (10 + lv('magnet') * 2) * longer(); if (k === 'rocket') { G.rush = true; devil(); G.rocket = (3 + lv('rocket') * .6) * longer(); G.roar = 1.1; const w = Save.d.wear; if (!Save.d.unic && w.skin === 'white' && w.jet === 'angel' && w.horn === 'unicorn' && w.tail === 'ribbon') { Save.d.unic = 1; Save.write(); } } if (k === 'gem') { G.gem = 9 * longer(); } if (k === 'fire') { G.rage = 100; ignite(); } if (k === 'shield') G.shield = (7 + lv('shield') * 1.5) * longer();
}

// 速度：一開始幾乎感覺不到，之後平順地越來越快，直向視野短所以上限低一點
const pace = m => 340 + (VW < 800 ? 200 : 300) * (1 - Math.exp(-((Math.max(0, m) / 3800) ** 1.3)));

/* ---------- 每步更新 ---------- */
const RISE = 1.9;
function rising(d, dt) { // 復活：倒地發光 → 飄起來 → 展翅，再落地起跑
  const was = 1 - d.rise / RISE; d.rise -= dt; const u = 1 - Math.max(0, d.rise) / RISE, q = clamp((u - .2) / .55, 0, 1), e = q * q * (3 - 2 * q);
  d.y = lerp(-26, -112, e) + Math.sin(u * 14) * 3 * e; d.flap = u < .72 ? .2 + Math.sin(u * 16) * .25 : lerp(.2, 1.05, Math.min(1, (u - .72) / .16)); d.fold = u < .72 ? .2 + Math.sin(u * 16 - .8) * .32 : d.flap; d.jaw = u > .8 ? Math.min(1, d.jaw + dt * 7) : 0;
  if (Math.random() < .5) P({ k: 'star', x: d.x + rnd(-95, 95), y: -rnd(0, 40), vx: rnd(-8, 8), vy: rnd(-150, -70), r: rnd(3, 8), life: rnd(.6, 1.1), w: rnd(-3, 3), g: 0 });
  if (was < .8 && u >= .8) { for (let i = 0; i < 18; i++) { const a = i * TAU / 18; P({ k: 'star', x: d.x, y: d.y, vx: Math.cos(a) * 260, vy: Math.sin(a) * 260, r: rnd(5, 10), life: .7, w: 2, g: 0 }); } }
  if (d.rise <= 0) { d.rise = 0; d.air = true; d.vy = 0; d.v = 260; d.beat = 0; Snd.music = 'run'; }
}
function gate(d, dt) { // 進天堂：畫面變白（這段時間遊戲暫停，不會因為看不到而撞上東西），全白時換景並先畫好貼圖，再慢慢亮回來
  d.gate += dt; d.bright = Math.min(1, d.gate / .18); if (d.bright < 1) return;
  if (!d.prep) { d.sky = 'heaven'; holy = true; if (!Save.d.heaven) { Save.d.heaven = 1; Save.write(); } d.prep = [...heavenJobs(), ...gobJobs()]; } const t = performance.now(); while (d.prep.length && performance.now() - t < 8) d.prep.shift()(); if (!d.prep.length && d.gate > .5) d.gate = 0;
}
function step(dt) {
  const d = G; if (d.gate > 0) return gate(d, dt); if (d.bright > 0) d.bright = Math.max(0, d.bright - dt / 1.1); if (d.rise > 0) return rising(d, dt); if (d.freeze > 0) { d.freeze -= dt; d.jaw = Math.min(1, d.jaw + dt * 2); if (d.freeze <= 0) roar(); return; }
  if (d.roar > 0) d.roar -= dt; if (d.wave && (d.wave.x += d.v * dt, d.wave.r += 1500 * dt) > d.wave.max) d.wave = null;
  for (const b of d.blocks) if (b.quake > 0 && !b.gone && (b.quake -= dt) <= 0) { wake(b.grp); if (b.mat !== 'barrel') shatter(b, false, true); }
  d.t += d.dead ? 0 : dt; if (d.ouch > 0) d.ouch -= dt; if (d.offer > 0 && ((d.offer -= dt) <= 0 || d.dead)) unoffer();
  if (d.dash) { if (d.x < d.dash && !d.dead) d.rocket = Math.max(d.rocket, .3); else d.dash = 0; }
  const base = pace(d.x / M);
  if (d.dead) { d.dead += dt; d.v *= d.y > -30 ? .93 : .985; if (d.y < -28) d.rot = Math.min(2.6, d.rot + dt * 5); d.vy += 1100 * dt; d.y += d.vy * dt; if (d.y > -26) { d.y = -26; d.vy *= -.25; d.rot *= .8; if (Math.abs(d.vy) < 40) d.vy = 0; } if (d.dead > 1.7) return down(); }
  else {
    d.v += ((d.dash ? 1500 : d.rocket > 0 ? 900 : base) - d.v) * Math.min(1, dt * 3);
    if (d.rocket > 0) { d.rocket -= dt; d.y += (-150 - d.y) * dt * 5; d.vy = 0; d.air = true; P({ k: 'puff', x: d.x - (Save.d.wear.jet === 'cape' ? 128 : 60), y: d.y - (Save.d.wear.jet === 'cloud' ? -26 : 36), c: pick(TRAIL[Save.d.wear.jet] || TRAIL.rocket), r: rnd(6, 14), life: .35 }); if (d.rocket <= 0) d.grace = 1.2; }
    else {
      if (hold && (d.held += dt) > .3) { d.held = 0; flap(); }
      d.vy = Math.min(520, d.vy + 980 * dt); d.y += d.vy * dt; const top = -(CEIL - 52); if (d.y < top) { d.y = top; d.vy = Math.max(0, d.vy); if (d.flaps >= HEAVEN && d.sky !== 'heaven') d.gate = .001; }
      if (d.y >= -38) { d.y = -38; d.vy = 0; d.air = false; d.flaps = 0; } if (!d.air) d.stam = Math.min(1, d.stam + dt / 2.4);
    }
    for (const k of ['beat', 'grace', 'magnet', 'shield', 'gem']) d[k] = Math.max(0, d[k] - dt);
    charge(dt * 2); if (d.rage >= 100 && d.fire <= 0) ignite();
  }
  d.x += d.v * dt; for (; d.x >= (d.hm + 1) * 100 * M; d.hm++) if (mate('bat') && !d.dead) { treat(PERK.bat); pop(d.x - 110, d.y - 110, '+' + PERK.bat, '#d9b8ff'); } d.shake *= .9; d.red = Math.max(0, d.red - dt * 1.1); d.white = Math.max(0, d.white - dt * 2);
  if (d.late) d.late = d.late.filter(l => (l.t -= dt) > 0 || (boom(l.x, l.y), false));
  spawn(); Body.setPosition(ground, { x: d.x, y: 100 }); Engine.update(engine, 1000 / 60);
  for (const w of wakeQ.splice(0)) wake(w); for (const b of boomQ.splice(0)) if (!b.gone) { drop(b); boom(b.position.x, b.position.y); }

  // 噴火（照原作錄影）：火球從嘴巴往前下方噴，衝到龍前方約 200 就停住、脹大，接著被龍追過，往後飄、微微上升、縮小成火星。高度留在噴出時的位置，所以龍一升降，火舌就拖成弧線
  if (d.fire > 0) { d.fire -= dt; d.rage = Math.max(0, d.fire / d.fireMax * 100); Snd.play('fire'); d.fT = ((d.fT || 0) + 1) % 3; if (!d.fT) d.balls.push({ x: d.x + 96, y: d.y - 24, w: rnd(470, 530), vy: rnd(95, 140), t: 0 }); }
  for (const f of d.balls) {
    f.t += dt; f.x += (d.v + f.w - 625 * f.t) * dt; f.vy -= 125 * dt; f.y = Math.min(-13, f.y + f.vy * dt); f.r = f.t < .8 ? 7 + 18 * f.t : 21.4 * Math.max(0, 1 - (f.t - .8) / .95) ** 1.25;
    if (Math.random() < .06) P({ k: 'puff', x: f.x, y: f.y, vy: -90, vx: rnd(0, 120), r: 3, c: blaze(Save.d.wear.blaze, T)[0], life: .7 }); const R = f.r + 9;
    for (const b of d.blocks) if (!b.gone) { const B = b.bounds; if (f.x > B.min.x - R && f.x < B.max.x + R && f.y > B.min.y - R && f.y < B.max.y + R) { if (b.mat === 'barrel') { drop(b); boom(b.position.x, b.position.y); } else if (!b.burn) { b.burn = rnd(.25, .7); wake(b.grp); } } }
    for (const q of d.gob) if (q.st !== 'fly' && Math.abs(q.x - f.x) < R + (q.big ? 24 : 12) && f.y > q.y - (q.big ? 90 : 50) - R && f.y < q.y + 20) { squash(q, true); if (q.big) boom(q.x + 16, q.y - 55); }
    for (const b of d.hang) if (!b.gone && Math.hypot(b.x - f.x, b.y - f.y) < R + 24) { b.gone = true; boom(b.x, b.y); }
  }
  d.balls = d.balls.filter(f => f.t < 1.72);
  for (const b of d.blocks) if (b.burn > 0 && !b.gone && (b.burn -= dt) <= 0) { b.burn = 1; shatter(b, true); }

  // 龍的身體用前後兩個圓判定
  const big = d.rocket > 0 ? 24 : d.shield > 0 ? 18 : 0, hs = [[d.x - 26, d.y - 4], [d.x + 26, d.y - 8], [d.x + 72, d.y - 30]], hr = [33, 35, 20];
  const touch = (x, y, r) => !d.dead && hs.some((h, i) => Math.hypot(x - h[0], y - h[1]) < hr[i] + r + big);
  for (const b of d.blocks) {
    if (b.gone) continue; const B = b.bounds; if (B.max.x < d.x - CX - 280 || b.position.y > 300) { drop(b); continue; }
    if (d.dead || B.min.x > d.x + 130 || B.max.x < d.x - 90) continue;
    if (b.mat === 'barrel') { if (touch(b.position.x, b.position.y, 9)) { drop(b); danger(b.position.x, b.position.y); } continue; }
    if (!hs.some((h, i) => Math.hypot(clamp(h[0], B.min.x, B.max.x) - h[0], clamp(h[1], B.min.y, B.max.y) - h[1]) < hr[i] + big)) continue;
    wake(b.grp); Snd.play('hit'); d.shake = Math.max(d.shake, 3.5); if (d.rocket <= 0) d.v *= /stone|brick/.test(b.mat) ? .982 : .99; shatter(b);
  }
  for (const q of d.gob) {
    if (q.st === 'fly') { q.x += q.vx * dt; q.vy += 1000 * dt; q.y += q.vy * dt; q.rot += q.spin * dt; continue; } // 被踩扁的會掉出畫面前方
    if (!q.big && !q.flee && !d.dead && q.st !== 'fall' && q.x > d.x && q.x - d.x < d.v * q.see) { q.flee = true; q.vx = rnd(110, 170); if (q.st === 'run') { q.vy = -130; q.y = -.1; } } // 看到龍靠近：嚇一跳、轉身逃跑；背炸藥的大哥布林不跑
    if (q.st === 'run') { if (q.y < 0) { q.vy += 1000 * dt; q.y = Math.min(0, q.y + q.vy * dt); } else if (q.flee) q.x += q.vx * dt; else if (!q.idle) q.x -= q.vx * dt; } /* 平常有的往前走、有的站著 */ else if (q.st === 'fall') { q.x += 40 * dt; q.vy += 1000 * dt; q.y += q.vy * dt; if (q.y >= 0) { q.y = 0; q.st = 'run'; } }
    if (q.big) { if (touch(q.x + 6, q.y - 40, 16)) { squash(q); danger(q.x + 10, q.y - 45); } } else if (touch(q.x, q.y - 14, 12)) squash(q);
  }
  for (const b of d.hang) { if (b.gone) continue; if (b.fall) { b.vy += 900 * dt; b.y += b.vy * dt; if (b.y > -16) { b.gone = true; boom(b.x, b.y); continue; } } if (touch(b.x, b.y, 10)) { b.gone = true; danger(b.x, b.y); } else if (!b.fall && (touch(b.x, b.y - 72, 20) || (b.quake > 0 && (b.quake -= dt) <= 0))) { b.fall = 1; b.vy = 0; Snd.play('gob'); for (let i = 0; i < 7; i++) P({ k: 'shard', x: b.x, y: b.y - 72, vx: d.v * .5 + rnd(-150, 200), vy: rnd(-200, 100), g: 600, w: rnd(-9, 9), life: .6, c: '#3fae3a', e: '#0c4f16', sw: 10, sh: 12, j: .5 }); } }
  if (!d.warned && [...d.hang, ...d.gob.filter(q => q.big), ...d.blocks.filter(b => b.mat === 'barrel').map(b => b.position)].some(b => b.x < d.x + 430 && b.x > d.x)) { d.warned = 1; if (tut) tip('紅臉木桶會扣心，閃開或等噴火燒掉', 2.6); }
  // 金幣與魔法卷軸
  const cx = d.x + 24, cy = d.y - 8;
  for (const c of d.coinsA) {
    if (c.vy !== undefined) { c.vy += 1000 * dt; c.x += c.vx * dt; c.y += c.vy * dt; if (c.y > -10) { c.y = -10; c.vy *= -.4; c.vx *= .6; } }
    if (d.dead) continue; const dx = cx - c.x, dy = cy - c.y, q = Math.hypot(dx, dy); if (d.magnet > 0 && q < 300 && q > 1) { const s = (d.v + 480) * dt / q; c.x += dx * s; c.y += dy * s; }
    if (touch(c.x, c.y, 13)) { c.gone = true; d.picks++; if (mate('slime') && d.picks % PERK.slime === 0) treat(1); d.coins += d.gem > 0 ? 3 : 1; charge(.1); ring(mate('cat') ? PERK.cat : .006); Snd.play('coin'); star(c.x, c.y, d.v * .7); star(c.x, c.y, d.v * .5); }
  }
  if (d.t > d.nextEgg && !d.eggs.length) { d.nextEgg = d.t + rnd(17, 26); d.eggs.push({ rx: -CX - 30, t: 0, hi: entry(d), h: rnd(110, Math.min(250, CEIL * .6)), k: pick(Object.keys(EGG)) }); }
  for (const o of d.eggs) { o.t += dt; o.rx += (o.t < 2.2 ? VW * .42 : -62) * dt; o.x = d.x + o.rx; const u = clamp((o.t - 1.35) / 1.1, 0, 1), k = u * u * (3 - 2 * u); o.y = -lerp(o.hi ?? o.h, o.h, k) - Math.sin(o.t * 1.7) * (12 + 36 * k); /* 先從高處飛到龍的前方，再降到原本的高度 */ if (Math.random() < .35) star(o.x - 14, o.y, d.v * .6); if (touch(o.x, o.y, 22)) { o.gone = true; hatch(o); } else if (o.t > 3 && o.rx < -VW * .3) o.gone = true; }
  flyTicket(d, dt, touch);
  const L = d.x - CX - 180, keep = o => !o.gone && o.x > L; d.blocks = d.blocks.filter(b => !b.gone); d.gob = d.gob.filter(q => keep(q) && q.y < 130); d.hang = d.hang.filter(keep); d.coinsA = d.coinsA.filter(keep); d.eggs = d.eggs.filter(o => !o.gone);
  const u0 = d.ph / TAU % 1; d.ph += dt * 14 * d.v / 340; const u1 = d.ph / TAU % 1, at = q => u0 <= u1 ? u0 < q && u1 >= q : u0 < q || u1 >= q;
  if (!d.air && !d.dead) for (const [q, x, n] of [[.66, 62, 4], [.14, -62, 7]]) if (at(q)) { Snd.play('step'); d.shake = Math.max(d.shake, 1.2); for (let i = 0; i < n; i++) P({ k: 'puff', x: d.x + x + rnd(-8, 8), y: -3, vx: rnd(-90, 60), vy: rnd(-95, -15), r: rnd(3, 8), life: rnd(.25, .5), g: 120, c: pick(d.sky === 'heaven' ? ['#ffffff', '#eef4ff', '#fff3cf'] : ['#e9dcb4', '#cdbb88', '#b9d86a']) }); } // 前腳抓地、後腳蹬地揚塵
  const fast = (d.v - 360) / 260; if (!calm && !d.dead && Math.random() < fast * .5) P({ k: 'line', x: d.x + VW * .8, y: -rnd(20, CEIL - 60), vx: -500 - d.v * .5, r: rnd(50, 130), life: .55 });  d.vh.unshift(d.air ? d.vy : 0); d.vh.length = Math.min(d.vh.length, 26); wingBeat(d, dt); if (petOn()) petMove(d.pet ||= { x: -190, y: -60, r: 0 }, d, dt, CEIL);
  d.jaw += ((d.fire > 0 || d.dead || d.roar > 0 ? 1 : d.ouch > 0 ? .5 : d.rocket > 0 ? .75 : .08) - d.jaw) * dt * 10;
}
function fx(dt) {
  for (const p of G.parts) { p.t += dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.w * dt; if (p.k === 'shard' && p.y > -5 && p.vy > 0) { p.y = -5; p.vy *= -.25; p.vx *= .5; p.w *= .4; } } G.parts = G.parts.filter(p => p.t < p.life);
  for (const p of G.pops) { p.t += dt; if (!p.icon) p.y -= 50 * dt; p.x += G.v * dt; } G.pops = G.pops.filter(p => p.t < 1);
}

/* ---------- 繪製 ---------- */
function fireball(c, f, k, top) { // top 0 畫外焰，1 畫火心，分兩輪畫火心才不會被後面的火球蓋住
  const r = f.r; if (r <= 0) return; const p = blaze(k, f.t + (k === 'rainbow' ? T * .5 : 0));
  if (top) { if (f.t < 1.25) { c.globalAlpha = .85; c.fillStyle = p[2]; c.beginPath(); c.arc(f.x + 1, f.y + r * .15, r * (p[3] ? .42 : .58), 0, TAU); c.fill(); } c.globalAlpha = 1; return; }
  if (p[3]) { c.globalAlpha = .4; c.fillStyle = p[3]; c.beginPath(); c.arc(f.x, f.y, r * 1.28, 0, TAU); c.fill(); }
  c.globalAlpha = .9; c.fillStyle = f.t > 1.15 ? p[1] : p[0]; c.beginPath(); c.arc(f.x, f.y, r, 0, TAU); c.fill(); const a = f.t > .8 ? -1.2 : -1.9 - (.8 - f.t) * .9; /* 火尾朝後上方，往後飄時改朝前上方 */ c.beginPath(); c.moveTo(f.x - r * .8, f.y); c.lineTo(f.x - r * .9 + Math.cos(a) * r, f.y - r * 1.5); c.lineTo(f.x + r * .5, f.y - r * .6); c.fill(); c.globalAlpha = 1;
}
function draw() {
  const r = size.r; g.setTransform(r, 0, 0, r, 0, 0); if (!G || mode === 'home' || mode === 'edit') { cave(g, PW, PH, T, Save.d, mode === 'edit' ? sel : null, mode === 'home' ? poked() : null); return; }
  const cam = G.x - CX, sh = calm ? 0 : G.shake; g.scale(S, S); g.translate(rnd(-sh, sh) * .4, GY + rnd(-sh, sh) * .4);
  backdrop(g, VW, -GY - 20, VH - GY + 20, cam, G.sky, CEIL); g.save(); g.translate(-cam, 0); const R = cam + VW + 90, L = cam - 120, vis = o => o.x > L && o.x < R;
  if (cam < 200) caveMouth(g, -60);
  for (const b of G.blocks) if (b.bounds.max.x > L && b.bounds.min.x < R) { if (b.mat === 'barrel') { barrel(g, b.position.x, b.position.y, T, b.angle, .92); continue; } const s = blockSprite(b.mat, b.w, b.h, b.burn > 0); g.save(); g.translate(b.position.x, b.position.y); g.rotate(b.angle); g.drawImage(s, -b.w / 2 - 3, -b.h / 2 - 3 + b.oy, b.w + 6, b.h + 6); g.restore(); if (b.burn > 0) flame(g, b.position.x, b.position.y, 9, T, blaze(Save.d.wear.blaze, T)); }
  for (const c of G.coinsA) if (vis(c)) coin(g, c.x, c.y, T, G.gem > 0 && Save.d.wear.loot); for (const b of G.hang) if (vis(b)) b.fall ? barrel(g, b.x, b.y, T, b.vy * .004, .85, true) : balloon(g, b, T);
  for (const q of G.gob) if (vis(q) && q.st !== 'fly') gobFast(g, q, T);
  g.fillStyle = 'rgba(20,20,0,.28)'; g.beginPath(); g.ellipse(G.x + 4, 6, 66 * (1 + G.y / 700), 6, 0, 0, TAU); g.fill();
  if (G.pet && petOn()) petRun(g, petOn(), G.pet, G.x, T);
  const o = { t: T, mood: G.dead || G.ouch > 0 ? 'hurt' : G.fire > 0 ? 'fury' : G.rocket > 0 || (G.rise > 0 && G.rise < RISE * .5) ? 'joy' : '', ph: G.ph, vh: G.vh, fold: G.fold, air: G.air || G.dead, flap: G.flap, jaw: G.jaw, rage: G.fire > 0, look: Save.d.wear, magnet: G.magnet > 0, rocket: G.rocket > 0 };
  if (G.rise > 0) {
    const u = 1 - G.rise / RISE, a = u < .3 ? u / .3 : u > .75 ? Math.max(0, (1 - u) / .25) : 1, down = u < .42, w = down ? clamp((u - .05) / .3, 0, .92) : clamp((.85 - u) / .35, 0, .92), px = Math.min(3, S * r);
    g.save(); g.translate(G.x, G.y); halo(g, a * .9, T); g.rotate(down ? 0 : -.12 * a); ghost(g, w, px, c => { if (down) { c.translate(0, 32); lying(c, o); } else dragon(c, o); }); g.restore();
  } else if (G.dead && G.y >= -27) { g.save(); g.translate(G.x, 6); lying(g, o); g.restore(); } else { const au = !G.dead && Save.d.wear.aura; g.save(); g.translate(G.x, G.y); if (au) aura(g, au, T, 0); g.save(); g.rotate(G.dead ? G.rot : clamp(G.vy / 1700, -.22, .3)); if (G.grace > 0 && G.ouch <= .2) { g.globalAlpha = .35 + Math.sin(T * 16) * .3; g.drawImage(glow(), -120, -118, 260, 220); g.globalAlpha = 1; } dragon(g, o); /* 無敵時背後閃白光 */ if (G.shield > 0 && (G.shield > 1.5 || Math.sin(T * 24) > 0)) shield(g, T, Save.d.wear.bolt); g.restore(); if (au) aura(g, au, T, 1); g.restore(); }
  for (const q of [0, 1]) for (const f of G.balls) fireball(g, f, Save.d.wear.blaze, q);
  for (const p of G.parts) {
    const a = Math.min(1, (1 - p.t / p.life) * 2.2); if (p.k === 'puff') { g.globalAlpha = a; g.fillStyle = p.c; g.beginPath(); g.arc(p.x, p.y, p.r, 0, TAU); g.fill(); continue; }
    if (p.k === 'line') { g.globalAlpha = a * .35; g.strokeStyle = '#fff'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x + p.r, p.y); g.stroke(); continue; }
    g.save(); g.globalAlpha = a; g.translate(p.x, p.y); g.rotate(p.a); if (p.k === 'star') { g.fillStyle = '#fffbe0'; g.beginPath(); for (let i = 0; i < 8; i++) { const q = i % 2 ? p.r * .28 : p.r; g.lineTo(Math.cos(i * Math.PI / 4) * q, Math.sin(i * Math.PI / 4) * q); } g.fill(); } else g.drawImage(shardSprite(p.c, p.e, p.j * 3 | 0), -p.sw * .6, -p.sh * .6, p.sw * 1.2, p.sh * 1.2); g.restore();
  } g.globalAlpha = 1;
  if (G.wave) shock(g, G.wave); for (const o of G.eggs) scroll(g, o.x, o.y, T); if (G.tk && G.tk.x) ticket(g, G.tk.x, G.tk.y, T, clamp(G.tk.vy / 900, -.6, .6), 1.15); for (const q of G.gob) if (q.st === 'fly' && vis(q)) { g.globalAlpha = clamp((130 - q.y) / 90, 0, 1); gobFast(g, q, T); } g.globalAlpha = 1; // 掉到地面以下就淡出
  g.textAlign = 'center'; for (const p of G.pops) { if (p.icon) { const s = Math.min(1, p.t * 6) * 1.5; g.save(); g.translate(p.x, p.y); g.globalAlpha = Math.min(1, (1 - p.t) * 2.5); g.fillStyle = '#ffd83a'; for (let i = 0; i < 12; i++) { g.rotate(TAU / 12); g.beginPath(); g.moveTo(0, 0); g.lineTo(-9 * s, -62 * s); g.lineTo(9 * s, -62 * s); g.fill(); } g.scale(s, s); p.icon === 'shard' ? petShard(g) : icon(g, p.icon, T, Save.d.wear.loot); g.restore(); continue; } g.globalAlpha = 1 - p.t * p.t; g.font = '38px "Lilita One","Noto Sans TC",sans-serif'; g.lineWidth = 7; g.strokeStyle = INK; g.strokeText(p.s, p.x, p.y); g.fillStyle = p.c; g.fillText(p.s, p.x, p.y); } g.globalAlpha = 1; g.textAlign = 'start'; g.restore();
  if (G.freeze > 0) { const u = 1 - G.freeze / FREEZE, z = u < .55 ? 1 + Math.sin(u * 14) * .06 : 1 + ((u - .55) / .45) ** 2 * 7, x = lerp(VW * .5, VW * .5, u), y = -Math.min(210, CEIL * .5); g.save(); g.translate(x, y); g.save(); g.rotate(u * .6); g.globalAlpha = Math.min(1, u * 5) * .8; g.fillStyle = '#ffe58a'; for (let i = 0; i < 10; i++) { g.rotate(TAU / 10); g.beginPath(); g.moveTo(0, 0); g.lineTo(-22, -150 * z); g.lineTo(22, -150 * z); g.fill(); } g.restore(); g.scale(1.7 * z * Math.min(1, u * 7), 1.7 * z * Math.min(1, u * 7)); icon(g, 'roar', T); g.restore(); if (u > .75) { g.globalAlpha = (u - .75) * 4; g.fillStyle = '#fff'; g.fillRect(0, -GY - 20, VW, VH + 40); g.globalAlpha = 1; } }
  if (G.bright > 0) { g.setTransform(r, 0, 0, r, 0, 0); g.globalAlpha = G.bright; g.fillStyle = '#fff'; g.fillRect(0, 0, PW, PH); g.globalAlpha = 1; }
  if (G.red > 0 || G.white > 0) { g.setTransform(r, 0, 0, r, 0, 0); if (G.red > 0) { const q = g.createRadialGradient(PW / 2, GY * S * .6, 0, PW / 2, GY * S * .6, Math.max(PW, PH) * .62); q.addColorStop(0, 'rgba(255,40,10,.12)'); q.addColorStop(1, 'rgba(230,20,0,.8)'); g.globalAlpha = G.red; g.fillStyle = q; g.fillRect(0, 0, PW, PH); } if (G.white > 0 && !calm) { g.globalAlpha = G.white * .5; g.fillStyle = '#fff'; g.fillRect(0, 0, PW, PH); } g.globalAlpha = 1; }
}
let hudSeen = {}; const once = (k, v, f) => { if (hudSeen[k] !== v) { hudSeen[k] = v; f(v); } };
// 遊戲中達成就跳出名稱；這局的數字要到結束才存，所以用「存檔加上這局」來比
const liveOf = k => { const v = Save.d[k] || 0; return k === 'far' ? Math.max(v, G.x / M) : k === 'gobs' ? v + G.gobs : k === 'booms' ? v + G.booms - G.hurts : k === 'gold' ? v + G.coins : k === 'safe' ? Math.max(v, G.safe, G.dead ? 0 : (G.x - G.from) / M) : v; };
const bells = []; let bellT = 0; // 通知一次出一個：滑進來、停 3 秒、收回去，再換下一個
function bell() {
  if (bellT || !bells.length) return; const [k, name, tier, n] = bells.shift(), gift = prize(k, n); $('toastS').textContent = '達成成就' + (gift ? `，獲得${gift}` : ''); medal($('toastC'), k, tier, true); $('toastN').textContent = name; $('toast').classList.add('on'); $('hud').classList.add('bell'); Snd.play('win');
  bellT = setTimeout(() => { $('toast').classList.remove('on'); bellT = setTimeout(() => { bellT = 0; $('hud').classList.remove('bell'); bell(); }, 450); }, 3350);
}
function bellOff() { clearTimeout(bellT); bellT = 0; bells.length = 0; $('toast').classList.remove('on'); $('hud').classList.remove('bell'); }
function feats(end) { // 只看每一類的下一個門檻
  if (!G.goal) G.goal = ACH.map(a => a.l.findIndex(([n]) => (Save.d[a.k] || 0) < n)); if (!end && (G.gate > 0 || G.bright > .3)) return;
  ACH.forEach((a, i) => { const q = a.l[G.goal[i]]; if (!q || liveOf(a.k) < q[0]) return; G.goal[i] = a.l[G.goal[i] + 1] ? G.goal[i] + 1 : -1; G.news.push(q[1]); bells.push([a.k, q[1], q[2], q[0]]); }); if (!end) bell();
}
function hud() {
  if (G.t > 5) unhint();
  feats();
  $('fly').style.transform = `scaleX(${G.stam})`; $('fire').style.transform = `scaleX(${G.rage / 100})`; $('fireI').style.left = G.rage + '%';
  once('f', G.fire > 0, v => $('fireBar').classList.toggle('on', v)); once('c', G.coins, v => $('hudC').textContent = num(v)); once('s', Math.floor(G.x / M) * 1 + G.pts, v => $('hudS').textContent = num(Math.max(0, v)));
  once('m', G.mult, v => $('multN').textContent = v + 'x'); once('r', Math.round((G.mult >= 3 ? 1 : G.ring) * 40), v => $('mult').style.setProperty('--p', v * 9 + 'deg'));
  once('h', `${G.hp}/${3 + lv('hp')}`, v => { const [n, all] = v.split('/').map(Number); $('hearts').innerHTML = Array.from({ length: all }, (_, i) => `<svg viewBox="0 0 24 22"${i < n ? '' : ' class="off"'}><path d="M12 20C-6 9 5-3 12 5c7-8 18 4 0 15z"/></svg>`).join(''); $('hearts').setAttribute('aria-label', `剩 ${n} 顆心，共 ${all} 顆`); });
}

/* ---------- 畫面切換 ---------- */
let back = 'home'; const SCR = ['home', 'shop', 'over', 'paused', 'revive', 'edit', 'code', 'opt', 'mail', 'vault'];
function show(id) { for (const k of SCR) $(k).hidden = k !== id; $('hud').hidden = !['hud', 'paused', 'revive'].includes(id); if (id === 'home') home(); if (id === 'shop') shop(); if (id === 'code') codeOpen(); if (id === 'opt') opt(); if (id === 'mail') mail(); if (id === 'vault') vault(); }
function tasks() { const ms = today(); $('missions').innerHTML = '<li><b>任務<small>每日 12:00/00:00 更新</small></b><span>每項 ' + PAY + ' 金幣</span></li>' + ms.map(([k, n, max]) => { const v = Math.min(max, Math.floor(+Save.d.prog[k] || 0)); return `<li class="${v >= max ? 'fin' : ''}"><span>${n}</span><span>${v >= max ? '完成' : v + '/' + max}</span></li>`; }).join(''); }
setInterval(() => { if (mode === 'home' && Save.d.day !== shift()) tasks(); }, 20000); // 停在主頁面時，時間到了也會換
function home() {
  mode = 'home'; Snd.music = 'home'; tasks();
  $('shopBtn').classList.toggle('dot', dotted()); // 抽獎券夠抽一次時，商店亮紅點
  const n = MAIL.filter((_, i) => !has('seen', i)).length; $('mailBtn').classList.toggle('dot', n > 0); $('mailBtn').setAttribute('aria-label', n ? `公告，${n} 封未讀` : '公告');
}
// 寶庫：之後放寵物，目前只有預告
// 寶庫：PETFREE 三隻免費，其他用 PETCOST 片碎片兌換，兌換前先確認；點一隻帶著跑，再點一次收回。選了哪隻存在 wear.pet（'none' 是沒帶），解鎖寫 own['pet-代號']，兩者都已進存檔碼
const petWarm = () => { const k = petOn(); if (!k) return; const c = document.createElement('canvas').getContext('2d'); c.scale(S * size.r, S * size.r); petRun(c, k, { x: 0, y: 0, r: 0 }, 0, 0); };
function vault() {
  const on = petOn(), lock = '<svg viewBox="0 0 16 18" width="13" aria-hidden="true"><path d="M4 8V5.500a4 4 0 0 1 8 0V8" fill="none" stroke="#fff" stroke-width="2.400"/><rect x="1.500" y="7.500" width="13" height="9.500" rx="2" fill="#fff"/></svg>';
  const n = Save.d.shard || 0; $('shN').textContent = num(n); { const c = $('shC').getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 60, 60); c.translate(30, 30); c.scale(1.35, 1.35); petShard(c); }
  $('petL').innerHTML = PETS.map(([k, name]) => { const ok = petOpen(k), can = !ok && n >= PETCOST; return `<button class="item pet${k === on ? ' eq' : ''}${ok || can ? '' : ' lock'}" data-k="${k}"${ok ? ` aria-pressed="${k === on}"` : ''}><b>${ok ? k === on ? '攜帶中' : '攜帶' : can ? '兌換' : lock + '未解鎖'}</b><canvas width="200" height="176" aria-hidden="true"></canvas><strong>${name}</strong><span>${PERKS[k]}</span>${ok ? '' : `<em>${PETCOST} 碎片</em>`}</button>`; }).join('');
  for (const b of $('petL').children) { const k = b.dataset.k, c = b.querySelector('canvas').getContext('2d'); c.translate({ fox: 108, phoenix: 122, golem: 106, mimic: 94 }[k] || 100, k === 'bat' ? 160 : 166); c.scale(1.9, 1.9); PET[k](c, 2.6); }
}
function swapAsk(k) { // 兌換前先確認；碎片不夠也能點開看，只是不能按
  const n = Save.d.shard || 0, less = PETCOST - n, c = $('swapC').getContext('2d'); trade = k; $('swapN').textContent = PETS.find(p => p[0] === k)[1]; $('swapP').textContent = PERKS[k]; $('swapL').textContent = less > 0 ? `需要 ${PETCOST} 片碎片，還差 ${less} 片` : `用 ${PETCOST} 片碎片，換完剩 ${n - PETCOST} 片`; $('swapOk').disabled = less > 0; $('swapOk').textContent = less > 0 ? '碎片不夠' : '確定兌換';
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 560, 260); c.translate({ fox: 290, golem: 288, mimic: 272 }[k] || 280, 236); c.scale(2.9, 2.9); PET[k](c, 2.6); $('swap').hidden = false; $('swapNo').focus({ preventScroll: true });
}
let trade = null; const swapShut = () => { $('swap').hidden = true; trade = null; };
function swapGo() { const k = trade, d = Save.d; swapShut(); if (!k || petOpen(k) || (d.shard || 0) < PETCOST) return; d.shard -= PETCOST; d.own['pet-' + k] = 1; d.wear.pet = 'none'; Snd.play('power'); carry(k); } // 換到就直接帶上
function carry(k) { if (!petOpen(k)) return swapAsk(k); const w = Save.d.wear; w.pet = w.pet === k ? 'none' : k; Save.write(); petWarm(); const y = $('petL').scrollTop; vault(); $('petL').scrollTop = y; $('petL').querySelector(`[data-k=${k}]`).focus({ preventScroll: true }); }
/* ---------- 公告 ----------
   新的公告加在 MAIL 最後面，畫面上會排在最上面。只能往後加，不能插隊或刪除（已發的文字可以改），最多 29 封，再多要另開存檔欄位。
   n 標題、day 日期、t 內文（可省略）、pot 附贈的復活藥水、shard 附贈的寵物碎片（可省略，一封只放一種）。存檔的 seen 記讀過哪些、mail 記領過哪些，一個位元一封 */
const MAIL = [
  { n: '感謝遊玩：）', day: '2027/1/1', pot: 10 },
  { n: '寵物系統上線啦！！', day: '2027/1/2', shard: 30 },
];
const has = (k, i) => Math.floor((Save.d[k] || 0) / 2 ** i) % 2 === 1, mark = (k, i) => { if (!has(k, i)) Save.d[k] = (Save.d[k] || 0) + 2 ** i; };
let letter = -1; // 打開的是哪一封
function read(i) { letter = i; if (i >= 0 && !has('seen', i)) { mark('seen', i); Save.write(); } mail(); }
function mail() {
  $('mailL').innerHTML = MAIL.map((m, i) => { const on = i === letter, got = has('mail', i); return `<article class="${on ? 'on' : ''}"><button class="mh${has('seen', i) ? '' : ' dot'}" data-i="${i}" aria-expanded="${on}"><b>${m.n}</b><small>${m.day}</small></button>` + (on ? `<div class="mb">${m.t ? `<p>${m.t}</p>` : ''}${m.pot || m.shard ? `<div class="gift"><canvas width="168" height="120"></canvas><span>${m.shard ? '寵物碎片' : '復活藥水'} <b>×${m.shard || m.pot}</b></span><button class="ok" data-get="${i}"${got ? ' disabled' : ''}>${got ? '已領取' : '領取'}</button></div>` : ''}</div>` : '') + '</article>'; }).reverse().join('');
  const c = $('mailL').querySelector('canvas')?.getContext('2d'); if (c) { c.translate(84, 58); if (MAIL[letter].shard) { c.scale(2.2, 2.2); petShard(c); } else { c.scale(1.5, 1.5); potion(c); } }
}
function claim(i) { const m = MAIL[i]; if (!(m?.pot || m?.shard) || has('mail', i)) return; mark('mail', i); if (m.pot) Save.d.pot = pots() + m.pot; if (m.shard) Save.d.shard = (Save.d.shard || 0) + m.shard; Save.write(); Snd.play('win'); mail(); }
/* ---------- 選項：聲音與成就 ---------- */
let page = 'set';
// 「更新」欄的內容，新的寫在最上面，版本號接著往上加。只寫「新增」的內容，調整和修改不寫。彩蛋、隱藏成就和成就送的外觀不要寫進來
const GIFTON = false; // 兌換碼暫時收起來（Han，2026-12-30）；改成 true 就會重新出現在設置，兌換紀錄都還在
const NEWS = [
  ['v0.27', '新增「寵物碎片」，集滿 30 片可以換新寵物'],
  ['v0.26', '新增「寵物」，到「寶庫」選一隻帶著跑'],
  ['v0.25', '新增「公告」'],
  ['v0.24', '新增 Google 登入'],
  ['v0.23', '新增「毫髮無傷」成就'],
  ['v0.22', '新增帽子「浴帽」「小黃鴨」和龍角「刺角」'],
  ['v0.21', '新增特效「泡泡」'],
  ['v0.20', '新增龍的「特效」'],
  ['v0.19', '新增衝刺造型「魔王披風」'],
  ['v0.18', '新增收集金幣成就和「寶石金幣造型」'],
  ['v0.17', '新增成就「真假獨角獸」'],
  ['v0.16', GIFTON ? '新增「兌換碼」和排行榜頭像' : '新增排行榜頭像'],
  ['v0.15', '新增「墨黑」龍'],
  ['v0.14', '新增更多龍的顏色'],
  ['v0.13', '新增「設置」和「更新」'],
  ['v0.12', '新增「成就」'],
  ['v0.11', '新增「排行榜」'],
  ['v0.10', '新增「存檔碼」，換手機也能接著玩'],
  ['v0.9', '新增「抽獎」，用局內拿到的抽獎券轉轉盤'],
  ['v0.8', '新增主畫面音樂，還有衝刺、火焰和護盾的造型'],
  ['v0.7', '新增更多尾巴造型'],
  ['v0.6', '新增「佈置」，自己擺放巢穴的家具'],
  ['v0.5', '新增「敵人」造型和更多建築'],
  ['v0.4', '新增「開局衝刺」、復活動畫和龍的表情'],
  ['v0.3', '新增「龍吼」道具，還有各種鞋子和爪子'],
  ['v0.2', '新增各種龍角和帽子'],
  ['v0.1', '新增飛行、噴火、升級能力和裝飾龍巢']], SOON = ['季節活動'];
function opt() {
  const d = Save.d; for (const b of $('optT').children) b.setAttribute('aria-pressed', b.dataset.k === page); $('optS').hidden = page !== 'set'; $('optA').hidden = page !== 'ach'; $('optN').hidden = page !== 'news'; if (page === 'news') $('optN').innerHTML = '<h3>已更新內容</h3><dl class="box" tabindex="0">' + NEWS.map(([v, t]) => `<dt>${v}</dt><dd>${t}</dd>`).join('') + '</dl><h3>預計更新內容</h3><ul class="box soon">' + SOON.map(t => `<li>${t}</li>`).join('') + '</ul>';
  $('muteBtn').setAttribute('aria-checked', !d.mute); $('muteBtn').querySelector('i').textContent = d.mute ? '關' : '開'; $('dotBtn').setAttribute('aria-checked', !d.nodot); $('dotBtn').querySelector('i').textContent = d.nodot ? '關' : '開'; let got = 0, all = 0;
  const list = ACH.map((a, i) => (ACH[i - 1]?.t === a.t ? '' : `<h3>${a.t}</h3>`) + a.l.map(([n, name, tier]) => { const v = Math.min(n, Math.floor(d[a.k] || 0)), ok = v >= n, veil = a.hide && !ok; all++; got += ok; return `<div class="ach${ok ? ' got' : ''}"><canvas width="132" height="132"${veil ? '' : ` data-m="${a.k},${tier},${+ok}"`}></canvas><div><b>${veil ? '???' : name}</b><span>${a.hide ? (ok || a.clue ? a.hide : '???') : a.say ? a.say : `${a.do} ${num(n)} ${a.u}`}${ok && prize(a.k, n) ? `<br>獲得「${prize(a.k, n)}」` : ''}</span>${ok || a.hide || a.say ? '' : `<u><s style="width:${v / n * 100}%"></s></u>`}</div><em>${ok ? '達成' : a.hide || a.say ? '' : num(v) + '/' + num(n)}</em></div>`; }).join('')).join('');
  $('optA').innerHTML = `<p class="sum">已達成 <b>${got}</b> / ${all}</p>` + list; for (const c of $('optA').querySelectorAll('canvas')) { const [k, t, ok] = (c.dataset.m || ',0,0').split(','); medal(c, k, +t, +ok, !k); }
}
function down() { // 倒下：還有藥水就能復活
  if (G.lives < 1) return finish(); mode = 'revive'; const n = pots(); $('revN').textContent = `這趟還能復活 ${G.lives} 次`; $('revS').textContent = n ? `你有 ${n} 瓶復活藥水` : `沒有藥水了，可以花 ${POT} 金幣`; const can = n || Save.d.coins >= POT; $('revBtn').disabled = !can; $('revBtn').textContent = n ? '復活' : can ? `花 ${POT} 金幣復活` : '金幣不夠'; const c = $('potC').getContext('2d'); c.setTransform(2, 0, 0, 2, 0, 0); c.clearRect(0, 0, 140, 100); c.translate(70, 46); potion(c); show('revive');
}
const unscathed = () => G.safe = Math.max(G.safe, (G.x - G.from) / M); // 這一局連續沒扣血的最遠一段（公尺）
function revive() { const n = pots(); if (n) Save.d.pot = n - 1; else if (Save.d.coins >= POT) Save.d.coins -= POT; else return; Save.write(); Object.assign(G, { from: G.x, dead: 0, rot: 0, lives: G.lives - 1, hp: 3 + lv('hp'), grace: 2.5, stam: 1, y: -26, vy: 0, air: true, v: 0, red: 0, rise: RISE, shake: 0, wave: null, roar: 0 }); hold = false; for (const b of G.hang) if (b.x < G.x + 260) b.gone = true; for (const q of G.gob) if (q.big && q.x < G.x + 260) q.gone = true; G.ouch = 0; mode = 'run'; if (!G.lives && !Save.d.revs) { Save.d.revs = 1; Save.write(); } Snd.play('revive'); show('hud'); }
function finish() {
  feats(true); bellOff();
  const m = Math.max(0, Math.floor(G.x / M)), sc = m + G.pts, d = Save.d, rec = sc > (d.hs || 0); mode = 'over'; tut = false; Snd.music = false;
  const ms = today(), got = { m, gob: G.gobs, smash: G.smash, coin: G.coins, fire: G.fires, boom: G.booms }; const gift = mate('mimic') ? Math.floor(G.coins * PERK.mimic) : 0; let bonus = 0; for (const k in got) d.prog[k] = (+d.prog[k] || 0) + got[k]; for (const [k, , max] of ms) if (d.prog[k] >= max && !d.paid[k]) { d.paid[k] = 1; bonus += PAY; }
  d.gobs = (d.gobs || 0) + G.gobs; d.booms = (d.booms || 0) + G.booms - G.hurts; d.gold = (d.gold || 0) + G.coins; if (!G.dead) unscathed(); d.safe = Math.max(d.safe || 0, Math.floor(G.safe));
  d.hs = Math.max(d.hs || 0, sc); d.far = Math.max(d.far || 0, m); d.coins += G.coins + bonus + gift; d.total += G.coins + bonus + gift; Save.write();
  $('overT').textContent = rec ? '新紀錄' : '得分'; $('overS').textContent = num(sc); $('overN').textContent = rec ? '' : '最高 ' + num(d.hs); $('overC').textContent = num(G.coins) + (bonus ? ' + 任務 ' + bonus : ''); $('overM').textContent = num(m) + ' m';
  const t = Math.floor(G.t); $('overL').innerHTML = [['撞毀建材', num(G.smash)], ['壓扁哥布林', G.gobs], ['引爆炸藥桶', G.booms], ...(G.treat ? [['寵物加分', '+' + num(G.treat)]] : []), ...(gift ? [['寵物金幣', '+' + num(gift)]] : []), ['本局抽獎券', `+${G.tix}${G.tix >= TKMAX ? ' (MAX)' : ''}`], ['本局寵物碎片', `+${G.shard}${G.shard >= SHMAX ? ' (MAX)' : ''}`], ['時間', `${t / 60 | 0}:${String(t % 60).padStart(2, '0')}`], ['存款', num(d.coins)], ...(G.news.length ? [['新成就', G.news.slice(0, 2).join('、') + (G.news.length > 2 ? `等 ${G.news.length} 個` : '')]] : [])].map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join(''); show('over');
}
/* ---------- 存檔碼 ----------
   格式：MD + 英文數字。內容是整份進度壓成的位元組，最後 3 個是檢查碼。物品用 BOOK 裡的順序編號，所以 BOOK 只能在最後面加新物品，不能插隊、改名或刪除，否則舊的存檔碼會對不上。商店加了新物品也要加進 BOOK（寫成新的一段，例如 " horn:new1,new2"）。
   讀回來時只收認得的物品，數字限制範圍，貼到壞掉或亂改的代碼也不會弄壞遊戲 */
const BOOK = 'horn:bone,gold,bull,ram,flame,antler,unicorn,demon hat:none,party,chef,cowboy,santa,pirate,tophat,viking,afro,wizard,crown tail:spade,mace,flame,ribbon,bow,heart,bell,balloon,fox,fin,lamp,scorpion,star,gem,peacock claw:bone,iron,gold,bear,web,hook,saber,crystal,flip,sneaker,rain,bunny,cowboy,jester,roller,armor ghat:cap,bald,bucket,party,chef,frog,cowboy,santa,pumpkin,pirate,viking,crown gfit:tunic,prison,beach,suit,ninja,bones,knight,hero gear:none,clown,mustache,patch,beard,shades garm:spear,pan,fish,fork,mallet,umbrella jet:rocket,firework,double,broom,cloud,plane,angel,phoenix blaze:orange,blue,green,pink,white,black,rainbow bolt:purple,yellow,blue,green,red,rainbow skin:red,rose,orange,blue,coal,white,jade,violet sec:sand,pink,yellow,sky,ash,wine stone:teal,ochre,mauve,blue,moss,clay,ice,lava,gold bg:purple,brown,maroon,navy,forest,black,dusk,aqua,plum gskin:green,blue,purple,pink,gray,orange den:fern,mushroom,torch,tulip,campfire,rug,crystal,chest,ruby,banner,statue,throne,daisy,cactus,pumpkin,glowcap,cake,bigteddy,nest,cauldron,bookshelf,pond,xmas,swordrock,armorset,hoard,web,bats,pennant,lantern,skullwall,painting,window,crest hat:mouse,halo skin:gold,lime,aqua,pink,brown,lilac sec:white,orange,mint,lilac,navy,coal skin:onyx loot:pink,shell,cash,crystal,jewel jet:cape aura:none,spark,ember,stars,bubble hat:shower,duck horn:spikes pet:none,fox,bat,slime,mimic,ghost,owl,golem,phoenix,cat'.split(' ').flatMap(g => { const [a, l] = g.split(':'); return l.split(',').map(b => [a, b]); }), PAGE = Object.fromEntries(BOOK.map(([a, b], i) => [a + '-' + b, i]));
const AZ = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz', NUMS = ['coins', 'total', 'far', 'hs', 'tix', 'pot'], EXTRA = ['gobs', 'booms', 'heaven', 'revs', 'gifts', 'unic', 'gold', 'devil', 'safe', 'mail', 'seen', 'shard'], POWS = ['hp', 'fly', 'fire', 'rage', 'magnet', 'rocket', 'shield'], EPOCH = Date.UTC(2026, 0, 1), DAY = 864e5;
const sumOf = a => { let h = 2166136261; for (const b of a) h = Math.imul(h ^ b, 16777619); h ^= h >>> 15; return [h & 255, h >> 8 & 255, h >> 16 & 255]; };
function pack(d) {
  const a = [], put = v => { v = Math.max(0, Math.floor(v) || 0); while (v > 127) { a.push(v % 128 + 128); v = Math.floor(v / 128); } a.push(v); }, list = l => { put(l.length); l.forEach(put); }, base = fresh().wear, z = v => { v = Math.round(v); return v < 0 ? -v * 2 - 1 : v * 2; };
  put((d.at - EPOCH) / DAY); for (const k of NUMS) put(k === 'pot' ? d.pot ?? 1 : d[k]); put(POWS.reduce((s, k) => s * 6 + clamp(d.up[k] || 0, 0, 5), 0));
  const bits = []; BOOK.forEach(([k, v], i) => { if (k === 'den' ? d.den[v] : d.own[k + '-' + v]) bits[i >> 3] |= 1 << (i & 7); }); put(bits.length); for (let i = 0; i < bits.length; i++) a.push(bits[i] || 0);
  list(Object.keys(base).filter(k => d.wear[k] !== base[k]).map(k => PAGE[k + '-' + d.wear[k]]).filter(i => i != null)); const at = o => Object.keys(o).map(k => PAGE['den-' + k]).filter(i => i != null); list(at(d.stow)); list(at(d.flip));
  const pl = Object.keys(d.place).filter(k => PAGE['den-' + k] != null && Array.isArray(d.place[k])); put(pl.length); for (const k of pl) { put(PAGE['den-' + k]); put(z(d.place[k][0])); put(z(d.place[k][1])); }
  list(EXTRA.map(k => d[k] || 0)); // 後來才加的數字放最後，前面寫個數；舊的存檔碼沒有這段，新的數字只能往 EXTRA 後面加
  let n = 1n, t = ''; for (const b of [...a, ...sumOf(a)]) n = n * 256n + BigInt(b); while (n) { t = AZ[Number(n % 62n)] + t; n /= 62n; } return 'MD' + t;
}
function unpack(text) { // 回傳乾淨的進度，或 null；先找完整的一段，再試試被換行切斷的
  text = String(text).slice(0, 5000); for (const t of [text, text.replace(/[\s\u200b-\u200d\ufeff]/g, '')]) for (const m of t.matchAll(/MD([0-9A-Za-z]{12,1500})/g)) { const d = decode(m[1]); if (d) return d; } return null;
}
function decode(t) {
  let n = 0n; for (const c of t) n = n * 62n + BigInt(AZ.indexOf(c)); const a = []; while (n > 1n) { a.unshift(Number(n % 256n)); n /= 256n; } if (n !== 1n || a.length < 4) return null; const sum = a.splice(-3); if (sumOf(a).some((v, i) => v !== sum[i])) return null;
  let p = 0, bad = false; const get = () => { let v = 0, m = 1; for (let i = 0; i < 7; i++) { if (p >= a.length) { bad = true; return 0; } const b = a[p++]; v += (b & 127) * m; m *= 128; if (b < 128) return v; } bad = true; return 0; }, list = f => { for (let c = get(); c > 0 && !bad; c--) f(get()); }, z = v => clamp(v % 2 ? -(v + 1) / 2 : v / 2, -3000, 3000), den = f => i => { if (BOOK[i]?.[0] === 'den') f(BOOK[i][1]); };
  const d = fresh(); d.at = EPOCH + Math.min(get(), 40000) * DAY; for (const k of NUMS) d[k] = Math.min(get(), 1e9); let u = get(); for (const k of [...POWS].reverse()) { if (u % 6) d.up[k] = u % 6; u = Math.floor(u / 6); }
  const c = get(); for (let i = 0; i < c * 8 && !bad; i++) { if (p + (i >> 3) >= a.length) bad = true; else if (a[p + (i >> 3)] >> (i & 7) & 1 && BOOK[i]) { const [k, v] = BOOK[i]; if (k === 'den') d.den[v] = 1; else d.own[k + '-' + v] = 1; } } p += c;
  list(i => { const b = BOOK[i]; if (b && b[0] !== 'den') d.wear[b[0]] = b[1]; }); list(den(k => { d.stow[k] = 1; })); list(den(k => { d.flip[k] = 1; })); for (let q = get(); q > 0 && !bad; q--) { const i = get(), x = z(get()), y = z(get()); den(k => { d.place[k] = [x, y]; })(i); }
  if (!bad && p < a.length) { let i = 0; list(v => { const k = EXTRA[i++]; if (k) d[k] = Math.min(v, 1e9); }); for (const k of ['heaven', 'revs', 'unic', 'devil']) d[k] = d[k] ? 1 : 0; }
  if (bad || p !== a.length) return null; const now = Save.d; return Object.assign(d, { mute: now.mute, nodot: now.nodot, day: now.day, prog: now.prog, paid: now.paid }); // 任務和聲音跟著這支手機
}
const feat = d => ACH.reduce((s, a) => s + a.l.filter(([n]) => (d[a.k] || 0) >= n).length, 0);
let found = null, askOpt = {}; const codeSay = (t, good) => { $('codeM').textContent = t; $('codeM').classList.toggle('good', !!good); };
function codeOpen() { $('codeT').value = pack(Save.d); $('codeP').value = ''; codeSay(''); codeAsk(null); window.MDOnline?.code(); }
function codeAsk(d, o = {}) { // o：獨立網站版可以換標題、說明和按鈕
  found = d; askOpt = o; $('codeAsk').querySelector('b').textContent = o.title || '要用這份存檔嗎？'; $('codeAsk').querySelector('p').textContent = o.note || '現在的進度會被蓋掉，不能復原。'; $('codeNo').textContent = o.no || '取消'; $('codeYes').textContent = o.yes || '確定恢復'; $('codeAsk').hidden = !d; $('codeOut').hidden = $('codeIn').hidden = !!d; if (!d) return; codeSay(''); const things = x => Object.keys(x.own).filter(k => k.includes('-') && x.own[k]).length + Object.keys(x.den).filter(k => x.den[k]).length;
  const c = Save.d, day = x => x.at ? new Date(x.at).toLocaleDateString('zh-TW', { month: 'numeric', day: 'numeric' }) : '無'; $('codeD').innerHTML = '<dt></dt><dd class="h">現在</dd><dd class="h">' + (o.col || '存檔碼') + '</dd>' + [['金幣', num(c.coins), num(d.coins)], ['最遠', num(c.far || 0) + ' m', num(d.far || 0) + ' m'], ['買過的物品', things(c), things(d)], ['抽獎券', c.tix || 0, d.tix || 0], ['寵物碎片', c.shard || 0, d.shard || 0], ['成就', feat(c), feat(d)], ['存檔日期', day(c), day(d)]].map(([a, b, e]) => `<dt>${a}</dt><dd>${b}</dd><dd>${e}</dd>`).join('');
}
async function codeCopy() {
  const t = $('codeT'), v = t.value; let ok = false; try { await navigator.clipboard.writeText(v); ok = true; } catch { try { t.focus(); t.setSelectionRange(0, v.length); ok = document.execCommand('copy'); } catch {} }
  if (ok) codeSay('已複製，找個地方貼上保管吧', true); else { t.focus(); t.setSelectionRange(0, v.length); codeSay('沒辦法自動複製，請長按代碼選「拷貝」'); }
}
async function codeCheck() { const v = $('codeP').value; if (!v.trim()) return codeSay('請先貼上存檔碼'); if (await window.MDOnline?.check(v)) return; const d = unpack(v); if (!d) return codeSay('這個存檔碼不完整或有錯，目前進度沒有改變'); $('codeP').blur(); codeAsk(d); }
function codeUse() { if (!found) return; const o = askOpt; Save.d = found; o.before?.(); Save.write(); gobLook(); if (jobs) { jobs.push(...gobJobs()); setTimeout(warm, 60); } home(); codeOpen(); codeSay('進度恢復好了', true); }
/* ---------- 兌換碼 ----------
   這裡只放雜湊，不放兌換碼本身；用 web/gift.mjs 產生。給的東西可以寫 coins 金幣、pot 復活藥水、tix 抽獎券、item 物品（BOOK 的種類-編號，例如 'hat-crown'、'den-cake'）。
   用過哪些記在存檔的 gifts，一個位元代表一個兌換碼，所以只能往後加，不能插隊或刪除；要停用就加 off: true。最多 29 個，再多要另開一個存檔欄位 */
const GIFTS = [
  { h: '2f0d9a7e00bedaf3a9ef469838741579', coins: 500 }];
const giftSay = (t, good) => { $('giftM').textContent = t; $('giftM').classList.toggle('good', !!good); };
async function gift() {
  const t = $('giftI').value.normalize('NFKC').toUpperCase().replace(/[\s-]/g, ''); if (!t) return giftSay('請先輸入兌換碼'); $('giftI').blur(); $('giftB').disabled = true; giftSay('確認中…', true);
  try {
    const E = new TextEncoder(), k = await crypto.subtle.importKey('raw', E.encode(t), 'PBKDF2', false, ['deriveBits']), h = [...new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: E.encode('nest-gift-1'), iterations: 150000 }, k, 128))].map(b => b.toString(16).padStart(2, '0')).join('');
    const i = GIFTS.findIndex(q => q.h === h), q = GIFTS[i], d = Save.d, bit = 2 ** i; if (!q || q.off) return giftSay('沒有這個兌換碼，請檢查有沒有打錯'); if (Math.floor((d.gifts || 0) / bit) % 2) return giftSay('這個兌換碼已經用過了');
    const got = []; d.gifts = (d.gifts || 0) + bit; if (q.coins) { d.coins += q.coins; d.total += q.coins; got.push(num(q.coins) + ' 金幣'); } if (q.pot) { d.pot = pots() + q.pot; got.push(`復活藥水 ${q.pot} 瓶`); } if (q.tix) { d.tix = (d.tix || 0) + q.tix; got.push(`抽獎券 ${q.tix} 張`); }
    if (q.item) { const [a, b] = q.item.split('-'); got.push(`「${deal(a === 'den' ? 'den:' + b : (COLORS[a] ? 'col:' : 'look:') + a + ':' + b).n}」`); if (a === 'den') d.den[b] = 1; else d.own[q.item] = 1; }
    Save.write(); $('giftI').value = ''; giftSay('兌換成功，獲得 ' + got.join('、'), true);
  } catch { giftSay('現在沒辦法兌換，請稍後再試'); } finally { $('giftB').disabled = false; }
}
/* ---------- 頭像 ---------- */
// 排行榜頭像要用的造型，寫成一串，例如 red.sand.bone.none.spade.orange.teal；新的項目只能往後加。認不得的就用預設
const FACE = ['skin', 'sec', 'horn', 'hat', 'tail', 'blaze', 'stone', 'claw'], faces = new Map(), myFace = () => FACE.map(k => Save.d.wear[k] || fresh().wear[k]).join('.');
function face(t) { // 回傳畫好的畫布，同樣的造型只畫一次
  const v = String(t || '').split('.'), w = fresh().wear; FACE.forEach((k, i) => { if (PAGE[k + '-' + v[i]] != null) w[k] = v[i]; }); const key = FACE.map(k => w[k]).join('.'); let s = faces.get(key); if (!s) { if (faces.size > 60) faces.clear(); s = document.createElement('canvas'); s.width = s.height = 180; avatar(s, w); faces.set(key, s); }
  const c = document.createElement('canvas'); c.width = c.height = 180; c.getContext('2d').drawImage(s, 0, 0); return c;
}
/* ---------- 抽獎轉盤 ---------- */
let rot = 0, hot = -1, spinning = false; const wheelOn = () => tab === 'wheel' && !$('shop').hidden;
function wheelDraw() { const c = $('wheelC').getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 620, 640); c.translate(310, 335); wheelArt(c, 262, rot, T, Save.d.wear, hot); }
function wheelText() { const n = Save.d.tix || 0; $('wheelT').textContent = `你有 ${n} 張抽獎券`; $('spin').disabled = spinning || n < SPIN; $('spin').textContent = spinning ? '轉動中' : n < SPIN ? `還差 ${SPIN - n} 張` : `抽一次（${SPIN} 張）`; for (const b of [$('shopX'), ...$('tabs').children]) b.disabled = spinning; }
function wheel() { hot = -1; $('wheelR').textContent = `集滿 ${SPIN} 張就能抽`; wheelText(); wheelDraw(); document.fonts?.load('20px "Lilita One"').then(() => { if (wheelOn() && !spinning) wheelDraw(); }).catch(() => {}); }
function spin() { // 停在哪個角度是均勻隨機，所以中獎機率等於格子大小；獎品先存檔再播動畫，中途關掉也不會不見
  const d = Save.d; if (spinning || (d.tix || 0) < SPIN) return; const at = Math.random() * 100; let i = 0, s = WHEEL[0][1]; while (at >= s && i < WHEEL.length - 1) s += WHEEL[++i][1];
  const p = WHEEL[i][0]; d.tix -= SPIN; if (p === 'pot') d.pot = pots() + 1; else if (p === 'shard') d.shard = (d.shard || 0) + SHARDS; else { d.coins += p; d.total += p; } Save.write();
  spinning = true; hot = -1; $('wheelR').textContent = ''; wheelText(); const r0 = rot % TAU, r1 = Math.ceil(r0 / TAU) * TAU + (calm ? 1 : 6) * TAU - at / 100 * TAU, ms = calm ? 1200 : 4800, t0 = performance.now(); let peg = 0;
  const go = now => { const u = clamp((now - t0) / ms, 0, 1); rot = r0 + (r1 - r0) * (1 - (1 - u) ** 3.4); const q = Math.floor(rot / (TAU / 16)); if (q !== peg) { peg = q; Snd.play('peg'); }
    if (u >= 1) { spinning = false; hot = i; $('wheelR').textContent = p === 'pot' ? '獲得 1 瓶復活藥水！' : p === 'shard' ? `獲得 ${SHARDS} 片寵物碎片！` : `獲得 ${num(p)} 金幣！`; Snd.play('win'); $('shopC').textContent = num(d.coins); $('tabs').lastChild.classList.toggle('dot', dotted()); wheelText(); const end = now + 2600, glowing = n => { if (!wheelOn() || spinning || hot < 0) return; wheelDraw(); if (n < end) requestAnimationFrame(glowing); }; glowing(now); return; }
    wheelDraw(); requestAnimationFrame(go); };
  requestAnimationFrame(go);
}
let tab = 'up'; const SHOW = 44.32; // 商店預覽特效時定格的時間點（三道電弧都亮著）
function shop() {
  const d = Save.d; $('shopC').textContent = num(d.coins); $('tabs').innerHTML = [['up', '能力'], ['look', '外觀'], ['den', '巢穴'], ['foe', '敵人'], ['wheel', '轉盤']].map(([k, n]) => `<button data-tab="${k}" class="${k === 'wheel' && dotted() ? 'dot' : ''}" aria-pressed="${k === tab}">${n}</button>`).join('');
  if (tab === 'wheel') { $('items').innerHTML = '<div id="wheel"><canvas id="wheelC" width="620" height="640"></canvas><p id="wheelR" aria-live="polite"></p><p id="wheelT"></p><button id="spin" class="big"></button></div>'; return wheel(); }
  const card = (n, p, head, act, off, on, ic) => `<button class="item${on ? ' eq' : ''}" data-act="${act}" ${off ? 'disabled' : ''}><b>${head}</b><canvas width="200" height="120" data-ic="${ic}"></canvas><strong>${n}</strong><span>${p}</span></button>`, gold = c => `<i class="c"></i>${num(c)}`;
  const sw = s => { const [n, c, ks] = COLORS[s], src = { skin: k => SKINS[k][1], sec: k => SECS[k], stone: k => STONES[k][0], bg: k => BGS[k], gskin: k => GSKIN[k][0] }[s]; return `<div class="sw"><p>${n}<span>${gold(c)}</span></p><div>` + ks.map(k => { const own = k === FREE[s] || d.own[s + '-' + k]; return `<button data-act="col:${s}:${k}" aria-label="${n} ${CNAME[k]}${own ? '' : ' ' + c + ' 金幣'}" aria-pressed="${d.wear[s] === k}" class="${own ? 'own' : ''}" style="background:${src(k)}"></button>`; }).join('') + '</div></div>'; };
  const wares = SL => SL.map(([sl, tt]) => `<h3>${tt}</h3><div class="grid">` + LOOKS.filter(l => l[0] === sl && won(l)).map(([s, k, n, c]) => { const own = !c || d.own[s + '-' + k], on = (d.wear[s] || 'none') === k; return card(n, '', on ? '使用中' : own ? '已擁有' : gold(c), `look:${s}:${k}`, 0, on, `look-${s}-${k}`); }).join('') + '</div>').join('');
  const prev = id => `<canvas id="${id}" width="640" height="260"></canvas>`;
  $('items').innerHTML = tab === 'up' ? '<div class="grid">' + card('復活藥水', `庫存 ${pots()} 瓶`, gold(POT), 'pot', 0, 0, 'pot') + UPS.map(u => { const l = lv(u.id), m = upMax(u), c = upCost(u, l); return card(u.n, `${u.p} ${l}/${m}`, l >= m ? '滿級' : gold(c), 'up:' + u.id, l >= m, l >= m, 'up-' + u.id); }).join('') + '</div>' + wares(SLOTS.pow)
    : SLOTS[tab] ? prev('pv') + (tab === 'foe' ? sw('gskin') : sw('skin') + sw('sec')) + wares(SLOTS[tab])
    : '<button id="editBtn">佈置</button>' + prev('pv') + sw('stone') + sw('bg') + [['地上擺飾', k => !WALL.has(k)], ['牆面與吊掛', k => WALL.has(k)]].map(([tt, f]) => `<h3>${tt}</h3><div class="grid">` + DEN.filter(q => f(q[0])).map(([k, n, c]) => card(n, '', d.den[k] ? (d.stow[k] ? '收起中' : '已擺放') : gold(c), 'den:' + k, d.den[k], d.den[k], 'den-' + k)).join('') + '</div>').join('');
  for (const q of $('items').querySelectorAll('[data-ic]')) { const c = q.getContext('2d'), [a, b, e] = q.dataset.ic.split('-'); c.translate(100, 64); c.scale(1.5, 1.5);
    if (a === 'pot') { c.scale(.8, .8); potion(c); } if (a === 'up') { if (b === 'hp') { c.scale(2.2, 2.2); shapeC(c, '#ff3b2a', c => { c.moveTo(0, 12); c.bezierCurveTo(-24, -4, -8, -18, 0, -7); c.bezierCurveTo(8, -18, 24, -4, 0, 12); }, INK, 1.5); } else if (b === 'fly') { c.translate(23, 31); c.scale(.42, .42); wing(c, 1, 1, SKINS[d.wear.skin] || SKINS.red, SECS[d.wear.sec] || SECS.sand); } else if (b === 'rage') { c.translate(-14, 4); c.scale(1.2, 1.2); head(c, { look: d.wear, jaw: 1, rage: 1 }); } else icon(c, b, 0); }
    if (a === 'look' && isFoe(b)) { const face = b === 'ghat' || b === 'gear'; c.translate(b === 'garm' ? 14 : 2, face ? 62 : 38); c.scale(face ? 1.75 : 1.5, face ? 1.75 : 1.5); goblin(c, { x: 0, y: 0, s: .7, spear: b === 'garm' }, 0, { ...d.wear, [b]: e }); }
    else if (a === 'look' && b === 'jet') { c.translate(e === 'angel' || e === 'phoenix' ? 8 : e === 'cloud' ? 0 : 6, e === 'angel' || e === 'phoenix' ? 25 : e === 'cloud' ? -56 : 2); if (e === 'angel' || e === 'phoenix') c.scale(.84, .84); c.scale(.92, .92); if (e === 'cape') { c.translate(18, 9); c.scale(.72, .72); } jet(c, e, .13); }
    else if (a === 'look' && b === 'blaze') { if (e === 'rainbow') for (const i of [0, 1, 2]) flame(c, (i - 1) * 20, 16 - (i === 1) * 2, i === 1 ? 19 : 13, .3, [hue(i * 120 + 5), 0, hue(i * 120 + 50, 80)]); else for (const [x, z] of [[-19, 12], [18, 13], [0, 20]]) flame(c, x, 16, z, .3 + x, blaze(e)); }
    else if (a === 'look' && b === 'aura') { c.translate(4, 12); c.scale(.62, .62); aura(c, e, SHOW, 0); dragon(c, { t: .1, ph: 0, look: d.wear, flap: .36, fold: .42, jaw: .1 }); aura(c, e, SHOW, 1); }
    else if (a === 'look' && b === 'loot') loot(c, e);
    else if (a === 'look' && b === 'bolt') { c.scale(.5, .5); c.translate(-8, 6); shield(c, .03, e); shield(c, .45, e); c.translate(8, -8); shapeC(c, e === 'rainbow' ? '#fff' : BOLT[e][0], poly(8, -34, -18, 6, -2, 6, -8, 34, 20, -8, 3, -8), INK, 2.5); }
    else if (a === 'look') { const o = { t: 0, look: { ...d.wear, [b]: e } }; if (b === 'horn' || b === 'hat') { c.translate(-10, 20); c.scale(.98, .98); if (b === 'horn') o.look.hat = 'none'; head(c, o); } else if (b === 'tail') { c.translate(14, 7); c.scale(.84, .84); const k = SKINS[d.wear.skin] || SKINS.red; hide(c, [[-14, 0, 3], [0, 5, 5], [16, 6, 8], [34, 2, 11], [52, -4, 14]], k, SECS[d.wear.sec] || SECS.sand, 4); tailTip(c, o, -16, -1, .3); } else { const k = SKINS[d.wear.skin] || SKINS.red; c.scale(2.05, 2.05); c.translate(-7, 7); limb(c, [-6, -26], [-1, -6], 7, 5, k[1], k[2]); paw(c, 0, 2, 0, k, CLAWS[e], 1.1); } }
    if (a === 'den') { c.translate(0, WALL.has(b) ? 0 : 30); c.scale(.8, .8); if (b === 'rug') { c.translate(0, -24); rug(c, -62, 50, -14, 14, 12); } else deco(c, b, .3); } }
  const pv = $('pv'); if (pv) { const c = pv.getContext('2d'); if (tab === 'foe') troop(c, 640, 260, d.wear); else if (tab === 'look') { c.fillStyle = '#93a8a4'; c.fillRect(0, 0, 640, 260); c.fillStyle = '#b4c4c0'; c.fillRect(0, 200, 640, 60); c.translate(320, 158); c.scale(1.65, 1.65); aura(c, d.wear.aura, SHOW, 0); dragon(c, { t: .1, ph: 0, look: d.wear, flap: .36, fold: .42, jaw: .1 }); aura(c, d.wear.aura, SHOW, 1); } else { c.save(); c.scale(.8, .8); c.translate(0, -50); cave(c, 800, 420, 1, d); c.restore(); } }
}
// 先看清楚再買：要花錢的項目一律跳出確認視窗
function deal(act) {
  const d = Save.d, [t, a, k] = act.split(':'); if (t === 'pot') return { n: '復活藥水', c: POT, go() { d.pot = pots() + 1; } };
  if (t === 'up') { const u = UPS.find(u => u.id === a); return { n: u.n + ` 升到 ${lv(a) + 1} 級`, c: upCost(u, lv(a)), bad: lv(a) >= upMax(u), go() { d.up[a] = lv(a) + 1; } }; }
  if (t === 'den') { const x = DEN.find(x => x[0] === a); return { n: x[1], c: x[2], bad: d.den[a], den: a, go() { d.den[a] = 1; } }; }
  const id = a + '-' + k, L = LOOKS.find(l => l[0] === a && l[1] === k), own = d.own[id] || (L ? !L[3] : k === FREE[a]);
  return { n: L ? L[2] : COLORS[a][0] + '：' + CNAME[k], c: own ? 0 : L ? L[3] : COLORS[a][1], bad: L && !won(L), wear: [a, k], go() { d.own[id] = 1; d.wear[a] = k; } };
}
function settle(act) { const x = deal(act), d = Save.d; if (x.bad || d.coins < x.c) return; d.coins -= x.c; x.go(); Snd.play('power'); Save.write(); if (x.wear && isFoe(x.wear[0])) { gobLook(); if (jobs) { jobs.push(...gobJobs()); setTimeout(warm, 60); } } const y = $('items').scrollTop; shop(); $('items').scrollTop = y; }
// 捲動條：iPhone 內建的停下來就會消失，所以自己畫在紙的右緣。平常半透明，滑動時變明顯，內容不用捲就不顯示
function slider(card, boxes) { // boxes 依序找第一個正在顯示、而且捲得動的區塊
  const bar = document.createElement('i'); bar.className = 'slide'; bar.setAttribute('aria-hidden', 'true'); card.append(bar); let off = 0, box = null;
  const fit = () => { box = boxes().find(b => b && b.clientHeight && b.scrollHeight > b.clientHeight + 4); bar.hidden = !box; if (!box) return; const h = box.clientHeight, all = box.scrollHeight, len = Math.max(44, h * h / all), top = box.getBoundingClientRect().top + box.clientTop - card.getBoundingClientRect().top - card.clientTop; bar.style.height = len + 'px'; bar.style.transform = `translateY(${top + clamp(box.scrollTop / (all - h), 0, 1) * (h - len)}px)`; };
  card.addEventListener('scroll', e => { fit(); if (e.target !== box) return; bar.classList.add('on'); clearTimeout(off); off = setTimeout(() => bar.classList.remove('on'), 500); }, { passive: true, capture: true });
  new ResizeObserver(fit).observe(card); new MutationObserver(fit).observe(boxes().at(-1), { childList: true, subtree: true });
}
slider($('items').parentNode, () => [$('items')]); slider($('petL').parentNode, () => [$('petL')]); slider($('optB').parentNode, () => [page === 'news' && $('optN').querySelector('dl'), $('optB')]);
let want = null;
function ask(act, src) {
  const x = deal(act), d = Save.d, short = x.c - d.coins, c = $('buyC').getContext('2d'); want = act; $('buyN').textContent = x.n; $('buyP').textContent = num(x.c); $('buyL').textContent = short > 0 ? `還差 ${num(short)} 金幣` : `買完剩 ${num(d.coins - x.c)} 金幣`; $('buyOk').disabled = short > 0; $('buyOk').textContent = short > 0 ? '金幣不夠' : '確定購買';
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 560, 260); const scene = x.den || (x.wear && ['stone', 'bg'].includes(x.wear[0]));
  if (scene) { const v = { ...d, den: { ...d.den, ...(x.den && { [x.den]: 1 }) }, wear: { ...d.wear, ...(x.wear && { [x.wear[0]]: x.wear[1] }) } }; c.scale(.72, .72); c.translate(0, -30); cave(c, 778, 400, 1, v); }
  else if (x.wear && isFoe(x.wear[0])) troop(c, 560, 260, { ...d.wear, [x.wear[0]]: x.wear[1] });
  else if (x.wear && isPow(x.wear[0])) { c.fillStyle = '#5c7484'; c.fillRect(0, 0, 560, 260); const fl = ['angel', 'phoenix'].includes(x.wear[1]); c.translate(275, fl ? 185 : x.wear[1] === 'cape' ? 172 : 150); c.scale(fl ? 1.25 : 1.45, fl ? 1.25 : 1.45); showoff(c, x.wear[0], { ...d.wear, [x.wear[0]]: x.wear[1] }); }
  else if (x.wear) { c.fillStyle = '#93a8a4'; c.fillRect(0, 0, 560, 260); c.fillStyle = '#b4c4c0'; c.fillRect(0, 210, 560, 50); c.translate(275, 162); c.scale(1.5, 1.5); const w = { ...d.wear, [x.wear[0]]: x.wear[1] }; aura(c, w.aura, SHOW, 0); dragon(c, { t: .1, ph: 0, look: w, flap: .36, fold: .42, jaw: .1 }); aura(c, w.aura, SHOW, 1); }
  else if (src) c.drawImage(src, 80, 10, 400, 240);
  $('buy').hidden = false; $('buyNo').focus({ preventScroll: true });
}
const shut = () => { $('buy').hidden = true; want = null; };
$('shop').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || b.disabled) return; if (b.id === 'spin') return spin(); if (b.id === 'editBtn') return edit(); if (b.dataset.tab) { tab = b.dataset.tab; shop(); $('items').scrollTop = 0; return; } const act = b.dataset.act; if (!act) return;
  const x = deal(act); if (x.bad || (x.wear && (Save.d.wear[x.wear[0]] || 'none') === x.wear[1])) return; x.c ? ask(act, b.querySelector('canvas')) : settle(act);
});
const on = (id, f) => $(id).addEventListener('click', () => { Snd.init(); f(); });
on('buyOk', () => { const a = want; shut(); if (a) settle(a); }); on('buyNo', shut); on('dash', dash); on('play', start); on('again', start); on('shopBtn', () => { back = 'home'; show('shop'); }); on('shopX', () => { shut(); show(back); }); on('overHome', () => show('home')); on('codeBtn', () => show('code')); on('codeX', () => show('home')); on('codeCopy', codeCopy); on('codeGo', codeCheck); on('codeNo', () => { const o = askOpt; codeAsk(null); o.cancel?.(); }); on('codeYes', codeUse); on('revBtn', revive); on('revX', finish);
on('mailBtn', () => { show('mail'); const n = MAIL.map((_, i) => !has('seen', i)).lastIndexOf(true); read(n < 0 ? MAIL.length - 1 : n); }); on('mailX', () => show('home')); on('vaultBtn', () => show('vault')); on('vaultX', () => { swapShut(); show('home'); }); on('swapNo', swapShut); on('swapOk', swapGo); $('petL').addEventListener('click', e => { const b = e.target.closest('button'); if (b) carry(b.dataset.k); }); $('mailL').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.get) claim(+b.dataset.get); else read(+b.dataset.i === letter ? -1 : +b.dataset.i); }); on('muteBtn', () => { Save.d.mute = !Save.d.mute; if (!Save.d.mute) { Snd.shut(); Snd.init(); } Snd.mute(Save.d.mute); Save.write(); opt(); }); on('dotBtn', () => { Save.d.nodot = !Save.d.nodot; Save.write(); opt(); }); on('optBtn', () => { page = 'set'; $('giftI').value = ''; giftSay(''); show('opt'); }); $('giftF').hidden = !GIFTON; $('giftF').addEventListener('submit', e => { e.preventDefault(); if (GIFTON) gift(); }); on('optX', () => show('home')); $('optT').addEventListener('click', e => { if (e.target.dataset.k) { page = e.target.dataset.k; opt(); $('optB').scrollTop = 0; } });
/* ---------- 佈置巢穴 ---------- */
let sel = null, grab = null; const owned = () => Object.keys(SPOTS).filter(k => Save.d.den[k]);
function tray() {
  const d = Save.d, ks = owned(); $('tray').innerHTML = ks.map(k => `<button data-k="${k}" class="${d.stow[k] ? 'stow' : ''}" aria-pressed="${k === sel}" aria-label="${DEN.find(q => q[0] === k)[1]}"><canvas width="112" height="112"></canvas></button>`).join(''); for (const b of $('tray').children) { const c = b.querySelector('canvas').getContext('2d'), w = WALL.has(b.dataset.k); c.translate(56, w ? 56 : 92); c.scale(w ? 1 : .98, w ? 1 : .98); deco(c, b.dataset.k, .3); }
  const has = !!sel, off = has && d.stow[sel]; $('edN').textContent = !ks.length ? '還沒有擺飾，先在商店買幾樣吧' : has ? DEN.find(q => q[0] === sel)[1] + (off ? '（收起中）' : '') : '拖曳擺飾來移動，點一下可以選取'; $('edStow').disabled = $('edFlip').disabled = !has; $('edStow').textContent = off ? '擺出來' : '收起來'; $('tray').hidden = !ks.length;
}
function edit() { mode = 'edit'; sel = null; show('edit'); tray(); }
const denAt = e => { const V = denView(PW, PH); return [(e.clientX - V.cx) / V.s, (e.clientY - V.cy) / V.s, V]; };
// 點一下睡著的龍：動一動又睡回去；連點幾下會被吵得更不耐煩
let nap = null; const NAP = 2.3;
function poked() { if (!nap) return null; const u = (T - nap.t0) / NAP; if (u >= 1) return null; return { u, k: nap.k, n: nap.n }; }
function poke(e) { if ($('home').hidden) return; const [x, y] = denAt(e); if (x < -152 || x > 88 || y < -58 || y > 14) return; const busy = poked(), n = nap && T - nap.t0 < NAP + 1 ? nap.n + 1 : 1; nap = { t0: busy ? T - NAP * .1 : T, k: ((nap ? nap.k : -1) + 1) % 3, n }; }
function pickUp(e) {
  const [x, y, V] = denAt(e), d = Save.d; let best = null, bd = 1e9;
  for (const k of owned()) if (!d.stow[k]) { const [a, b, z] = denSpot(d, k, V, PH), [l, t, r, u] = denBox(k, d.flip[k]).map(v => v * z), mx = (l + r) / 2, my = (t + u) / 2, hw = Math.max(30, (r - l) / 2 + 6), hh = Math.max(30, (u - t) / 2 + 6), px = Math.abs(x - a - mx) / hw, py = Math.abs(y - b - my) / hh; if (px < 1 && py < 1) { const q = Math.hypot(px, py) - (k === sel ? .3 : 0); if (q < bd) { bd = q; best = [k, a - x, b - y]; } } }
  sel = best && best[0]; grab = best; tray(); $('tray').querySelector('[aria-pressed=true]')?.scrollIntoView({ inline: 'center', block: 'nearest' });
}
function dragTo(e) { if (!grab) return; const [x, y, V] = denAt(e); Save.d.place[grab[0]] = denFit(grab[0], x + grab[1], y + grab[2], V, PH, Save.d.flip[grab[0]]).slice(0, 2).map(Math.round); }
$('tray').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; sel = b.dataset.k; if (Save.d.stow[sel]) { delete Save.d.stow[sel]; Save.write(); } const x = $('tray').scrollLeft; tray(); $('tray').scrollLeft = x; });
on('edOk', () => { sel = grab = null; Save.write(); mode = 'home'; show('shop'); }); // 從商店的巢穴頁進來，就回到那一頁
on('edStow', () => { const d = Save.d; if (!sel) return; if (d.stow[sel]) delete d.stow[sel]; else d.stow[sel] = 1; Save.write(); tray(); });
on('edFlip', () => { const d = Save.d; if (!sel) return; if (d.flip[sel]) delete d.flip[sel]; else d.flip[sel] = 1; Save.write(); });
const pause = () => { if (mode === 'run') { mode = 'pause'; hold = false; show('paused'); } }; on('pauseBtn', pause); on('resume', () => { mode = 'run'; show('hud'); }); on('quit', finish);
let pid = null; cv.addEventListener('pointerdown', e => { e.preventDefault(); pid = e.pointerId; mode === 'edit' ? pickUp(e) : mode === 'home' ? poke(e) : press(); }); addEventListener('pointermove', e => { if (mode === 'edit' && e.pointerId === pid) dragTo(e); }); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { if (e.pointerId === pid) { hold = false; pid = null; if (grab) { grab = null; Save.write(); } } });
document.addEventListener('touchstart', e => { if (e.target === cv) e.preventDefault(); }, { passive: false }); document.addEventListener('contextmenu', e => { if (!['TEXTAREA', 'INPUT'].includes(e.target.tagName)) e.preventDefault(); });
addEventListener('keydown', e => { if (e.repeat || !['run', 'pause'].includes(mode)) return; if (mode === 'run' && (e.code === 'Space' || e.code === 'ArrowUp')) { e.preventDefault(); press(); } if (e.code === 'KeyP') mode === 'pause' ? $('resume').click() : pause(); }); for (const n of ['touchend', 'pointerup', 'keydown']) addEventListener(n, () => { if (!Snd.ac || Snd.bad || Snd.ac.state !== 'running') Snd.init(); }); /* 手機要先碰一下畫面才准出聲 */ addEventListener('keyup', e => { if (e.code === 'Space' || e.code === 'ArrowUp') hold = false; });
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); Snd.keep = true; Snd.shut(); } });

let last = 0, acc = 0, slow = { n: 0, t: 0, base: 0, off: false };
function pacing(dt) { // 連續掉格就降一點解析度；降了沒有變順就還原，不再嘗試
  if (slow.off || dt > .2) return; slow.n++; slow.t += dt; if (slow.n < 100) return; const m = slow.t / slow.n; slow.n = slow.t = 0;
  if (slow.base) { if (m > slow.base * .93) { size.cap = slow.old; slow.off = true; size(); return; } slow.base = 0; }
  if (m > .0195) { const c = size.r; if (c <= 1.1) { slow.off = true; return; } slow.base = m; slow.old = c; size.cap = Math.max(1, c - .4); size(); }
}
function loop(now) {
  requestAnimationFrame(loop); const raw = (now - last) / 1000 || 0; let dt = Math.min(.05, raw); last = now; const q = Math.round(dt * 120); if (q && Math.abs(dt * 120 - q) < .35) dt = q / 120; // 對齊螢幕更新，避免一格走兩步、一格不動的抖動
  if (mode === 'home' || mode === 'edit') Snd.tick(); if (mode !== 'pause') T += dt; let moved = mode !== 'run';
  if (mode === 'run') { pacing(raw); acc += dt; while (acc >= 1 / 60 - 1e-5 && mode === 'run') { step(1 / 60); acc -= 1 / 60; moved = true; } if (!(G.freeze > 0)) fx(dt); hud(); Snd.tick(); if (tipT > 0 && (tipT -= dt) <= 0) $('tip').style.opacity = 0; } if (moved) draw();
}
// 在巢穴時分批把場景貼圖先畫好，遊戲中就不用臨時畫
let jobs = null;
function warm() {
  if (mode === 'run') return setTimeout(warm, 500);
  if (!jobs) { gobLook(); jobs = []; const sky = skyNow(); jobs.push(() => mountains(sky), () => forest(sky), () => clouds(sky), glow, () => balloon(document.createElement('canvas').getContext('2d'), { x: 0, y: 0 }, 0)); for (const b of [0, 1, 2]) jobs.push(() => groundTile(b), () => bush(b, 0), () => bush(b, 1));
    const keep = G; G = { x: 0, coinsA: [], hang: [], gob: [], blocks: [] }; dry = new Set(); for (let i = 0; i < 4; i++) for (const k in PLANS) PLANS[k](0); const all = [...dry]; dry = null; G = keep;
    for (const q of all) { const [m, w, h] = q.split('|'); if (m !== 'barrel') jobs.push(() => blockSprite(m, +w, +h, false), () => blockSprite(m, +w, +h, true)); } for (const k of [...Object.values(MAT), BURNT]) for (let j = 0; j < 3; j++) jobs.push(() => { shardSprite(k[0], k[2], j); shardSprite(k[1], k[2], j); });
    for (let n = 0; n < 9; n++) jobs.push(() => { coinSprite(false, n); coinSprite(Save.d.wear.loot, n); }); jobs.push(...gobJobs(), ...auraJobs(Save.d.wear.aura), petWarm); }
  Snd.render(); const t = performance.now(); while (jobs.length && performance.now() - t < 7) jobs.shift()(); if (jobs.length) setTimeout(warm, 16);
}
function gobJobs() { const c = document.createElement('canvas').getContext('2d'), out = []; for (const o of [{}, { pack: true }, { spear: true }, { big: true }]) for (const burnt of [false, true]) { out.push(() => gobFast(c, { ...o, burnt, x: 0, y: 0, s: 0, st: 'fly' }, 0)); if (!burnt) { out.push(() => gobFast(c, { ...o, x: 0, y: 0, st: 'stand' }, 0)); for (let q = 0; q < 8; q++) out.push(() => gobFast(c, { ...o, x: 0, y: 0, st: 'stand', flee: true, s: q * TAU / 8 }, 0)); } } return out; }
Save.onload = () => { gobLook(); if (mode === 'home') { if (!$('shop').hidden) shop(); if (!$('mail').hidden) mail(); if (!$('vault').hidden) vault(); home(); } };
window.MDKit = { face, myFace, pack, unpack, codeAsk, codeSay, codeOpen, show, home, num, SCR, get mode() { return mode; } }; // 給獨立網站版的 online.js 用
window.__md = { get G() { return G; }, get mode() { return mode; }, press, release() { hold = false; }, start, step, fx, hatch, draw, revive, finish, danger, PLANS };
gobLook(); show('home'); requestAnimationFrame(loop); Save.cloud(); setTimeout(warm, 60);
}
