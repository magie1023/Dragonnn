// 存檔：先寫在這台裝置，能連上時同步到玩家自己的私人資料
const KEY = 'md-save-1';
const fresh = () => ({ at: 0, coins: 0, total: 0, best: 0, up: {}, own: { skin: 1, horn: 1, tail: 1, claw: 1 }, wear: { skin: 'red', sec: 'sand', stone: 'teal', bg: 'purple', horn: 'bone', hat: 'none', tail: 'spade', claw: 'bone', gskin: 'green', ghat: 'cap', gfit: 'tunic', gear: 'none', garm: 'spear', jet: 'rocket', blaze: 'orange', bolt: 'purple', loot: 'pink', aura: 'none', pet: 'none' }, den: {}, place: {}, stow: {}, flip: {}, day: '', prog: {}, paid: {}, mute: false, nodot: false, tix: 0, gobs: 0, booms: 0, heaven: 0, revs: 0, gifts: 0, unic: 0, gold: 0, devil: 0, safe: 0, mail: 0, seen: 0, shard: 0 });
const Save = {
  d: fresh(), doc: null, busy: false, dirty: false, onload: null,
  adopt(s) { if (s && typeof s === 'object') { const f = fresh(); this.d = { ...f, ...s, wear: { ...f.wear, ...s.wear } }; } },
  write() {
    this.d.at = Date.now();
    try { localStorage.setItem(KEY, JSON.stringify(this.d)); } catch {}
    this.push(); this.onwrite?.();
  },
  async push() {
    if (!this.doc) return;
    if (this.busy) { this.dirty = true; return; }
    this.busy = true;
    try { await this.doc.set(JSON.parse(JSON.stringify(this.d))); } catch {}
    this.busy = false;
    if (this.dirty) { this.dirty = false; this.push(); }
  },
  async cloud() {
    try {
      const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]);
      if (!db || !user) return;
      const doc = db.doc('data/users/' + await user.id() + '/save');
      const snap = await doc.get();
      if (snap.metadata?.fromCache && !snap.exists) return;
      const c = snap.exists ? JSON.parse(JSON.stringify(snap.data())) : null;
      if (c && c.at > this.d.at) { this.adopt(c); this.onload?.(); }
      this.doc = doc;
      if (!c || c.at < this.d.at) this.push();
    } catch {}
  }
};
try { Save.adopt(JSON.parse(localStorage.getItem(KEY))); } catch {}
window.MDSave = Save;
