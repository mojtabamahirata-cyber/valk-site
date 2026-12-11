# Valk — Self-Hosting & Deployment Guide

## 1) Website & Dashboard (Node.js + Express + Vite + React)
1. Install Node.js 20+ on your server.
2. Copy `.env.example` to `.env` and set your variables:
   - `APP_URL="https://your-domain.com"` (must match your Discord OAuth2 Redirect URI `https://your-domain.com/auth/callback`)
   - `DISCORD_CLIENT_ID="YOUR_CLIENT_ID"`
   - `DISCORD_CLIENT_SECRET="YOUR_CLIENT_SECRET"`
   - `DISCORD_BOT_TOKEN="YOUR_BOT_TOKEN"`
3. Install dependencies & build:
   ```bash
   npm install
   npm run build
   NODE_ENV=production npx tsx server.ts
   ```
   *(Runs on port `3000` by default — put Nginx/Caddy HTTPS reverse proxy in front of port `3000`.)*

## 2) Discord Bot (`bot/`)
1. Enter `cd bot`
2. Copy `bot/.env.example` to `bot/.env` and set `DISCORD_BOT_TOKEN`, `DISCORD_CLIENT_ID`, and `VALK_DASHBOARD_URL="https://your-domain.com"`.
3. Install & start (use PM2 or systemd to keep it online 24/7):
   ```bash
   npm install
   npm start
   ```

## 3) صفحات الموقع (مدموجة من موقع Valk القديم)
الصفحات تشتغل بالـ hash داخل نفس تطبيق React (ما تحتاج سيرفر إضافي):
`#/features` `#/commands` `#/fun` `#/servers` `#/updates` `#/support` `#/terms` `#/privacy`

- المحتوى مولَّد من الموقع القديم: `node tools/build_content.mjs مسار_موقع_valk_القديم` يكتب `src/content/siteContent.ts` (يحوّل زرزور → ديسكورد ويعتبر «شغّال» فقط الميزات الموجودة فعلاً ببوت ديسكورد).
- قائمة السيرفرات: ضع `public/servers.json` بالشكل `[{"name":"..","members":123,"icon":"رابط"}]`. إذا ما موجود يعرض `public/servers.example.json` (تجريبي).
- أوامر السلاش الشغّالة والأسئلة الشائعة وخطوات الإعداد مكتوبة بـ `src/pages/SitePages.tsx` — عدّلها لما تضيف أوامر جديدة للبوت.
