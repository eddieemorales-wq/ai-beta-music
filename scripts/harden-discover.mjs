cd C:\Users\eddie\Documents\ai-beta-music
New-Item -ItemType Directory -Path scripts -Force | Out-Null
Get-Clipboard | Set-Content scripts\harden-discover.mjs -Encoding UTF8
node scripts\harden-discover.mjs
git diff --stat app\discover\page.tsx
