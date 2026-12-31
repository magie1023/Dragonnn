# Dragonnn

內有惡龍，勿擾！粉絲復刻版（非官方），美術與聲音皆為重新製作。

- `game/`：遊戲本體
- `web/`：網站版多出來的部分（排行榜、雲端存檔、Firebase 設定與安全規則）
- `site/`：實際上線的檔案，由 `web/build.sh` 產生，不要直接改
- `index.html`、`.nojekyll`：給 GitHub Pages 用，打開後轉到 `site/`

改完後在 `web/` 執行 `npm install` 和 `npm run build`，再推上 `main`。
`web/firestore.rules` 有改時，要另外貼到 Firebase 主控台的 Firestore「規則」頁發布。

新增兌換碼：在 `web/` 執行 `node gift.mjs 兌換碼`，把印出的雜湊和獎勵加到 `game/game.js` 的 `GIFTS` 最後面（只能往後加）。
