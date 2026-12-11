# Valk v3.0 — نسخة الموقع المدمجة

هذه هي نسخة React/Vite + Express التي تحتوي على التصميم الجديد وواجهات API ولوحة التحكم والبوت.

## التشغيل على استضافة Node.js
1. استخدم Node.js 20 أو أحدث.
2. انسخ `.env.example` إلى `.env` واملأ القيم الحقيقية:
   - `APP_URL`
   - `DISCORD_CLIENT_ID`
   - `DISCORD_CLIENT_SECRET`
   - `DISCORD_BOT_TOKEN`
3. من جذر المشروع نفّذ:
   ```bash
   npm install
   npm run build
   npm start
   ```
4. افتح المنفذ `3000` عبر الاستضافة أو اربطه بدومين HTTPS.

## تشغيل البوت
البوت منفصل عن خادم الموقع:
```bash
cd bot
```
انسخ `bot/.env.example` إلى `bot/.env`، ثم عيّن:
- `DISCORD_BOT_TOKEN`
- `DISCORD_CLIENT_ID`
- `VALK_DASHBOARD_URL` = رابط الموقع المنشور

ثم:
```bash
npm install
npm start
```

## مهم
- لا ترفع ملفات `.env` ولا تشارك توكن البوت أو Client Secret.
- لا تستخدم GitHub Pages لاستضافة النسخة الكاملة؛ GitHub Pages لا يشغّل خادم Express ولا مسارات OAuth/API. ارفع الكود إلى GitHub كمستودع مصدر، وشغّله على استضافة Node.js مثل Run.app.
- أزلت سير عمل GitHub Pages الذي كان ينشر `dist` كصفحة ثابتة، لأن ذلك سيعرض التصميم فقط دون وظائف API/تسجيل الدخول.
- لا يمكن اختبار تسجيل الدخول الفعلي دون بيانات Discord الصحيحة وإعداد Redirect URI في Developer Portal.
