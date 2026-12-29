// 產生兌換碼的雜湊，貼進 game/game.js 的 GIFTS。用法：node gift.mjs 兌換碼
import { pbkdf2Sync } from 'node:crypto';
const t = (process.argv[2] || '').normalize('NFKC').toUpperCase().replace(/[\s-]/g, '');
if (!/^[0-9A-Z]{4,24}$/.test(t)) { console.error('兌換碼只能用 4 到 24 個數字或英文字母'); process.exit(1); }
console.log(pbkdf2Sync(t, 'nest-gift-1', 150000, 16, 'sha256').toString('hex'));
