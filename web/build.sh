#!/bin/bash
# 用法：在 web/ 執行 npm install，再執行 bash build.sh。遊戲本體來自 ../game，產出在 ../site
set -e; cd "$(dirname "$0")"; mkdir -p ../site; cp ../game/{matter.min.js,sound.js,art.js,pets.js} ../site/
{ cat ../game/save.js; echo 'window.MDSave = Save;'; } > ../site/save.js; cp ../game/game.js ../site/; cat ../game/style.css src/online.css > ../site/style.css; cp config.js ../site/; [ -d icons ] && cp icons/* ../site/; touch ../site/.nojekyll
NODE_PATH="${1:-.}/node_modules" "${1:-.}/node_modules/.bin/esbuild" src/online.js --bundle --minify --format=iife --target=safari15 --legal-comments=none --outfile=../site/online.js --log-level=warning
V=$(cat ../site/*.js ../site/*.css | sha1sum | cut -c1-8)
python3 - "$V" <<'P'
import re,sys
v=sys.argv[1]; s=open('../game/index.html').read()
s=re.sub(r'<meta name="claude:search"[^>]*>\n','',s)
s=s.replace('<link rel="stylesheet" href="https://fonts','<meta name="description" content="點一下拍翅膀，撞毀哥布林的建築，噴火燒掉一切。"><meta name="robots" content="noindex"><meta name="theme-color" content="#1f1a1c"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="內有惡龍"><link rel="icon" href="icon.png"><link rel="apple-touch-icon" href="icon.png"><link rel="manifest" href="manifest.webmanifest">\n<link rel="stylesheet" href="https://fonts',1)
s=s.replace('<script src="game.js"></script>','<script src="game.js"></script>\n<script src="config.js"></script>\n<script src="online.js" defer></script>')
s=re.sub(r'(src|href)="([a-z.]+\.(?:js|css))"',lambda m:f'{m[1]}="{m[2]}?v={v}"',s)
open('../site/index.html','w').write(s)
P
