# نشر Valk v3.1 — GitHub Pages + Cloudflare Workers

## قبل البدء
هذه الحزمة تفصل الواجهة عن API. واجهة الموقع تبقى على GitHub Pages، وواجهات API/OAuth على Cloudflare Workers. لا تضع أي Discord token أو client secret داخل ملفات `public/` أو ملفات الواجهة.

## 1) تجهيز Cloudflare KV
1. افتح Cloudflare Dashboard وأنشئ KV Namespace باسم `VALK_KV`.
2. انسخ Namespace ID وضعه مكان `PASTE_KV_NAMESPACE_ID_HERE` في `wrangler.toml`.
3. من Termux/بيئة فيها Node.js ثبّت Wrangler: `npm install -g wrangler`.
4. سجّل الدخول: `wrangler login`.
5. انشر العامل: `wrangler deploy`.

## 2) إعداد أسرار ومتغيرات Worker
من Cloudflare Dashboard > Workers & Pages > valk-api > Settings > Variables and Secrets:
- `DISCORD_CLIENT_ID` = Application ID
- `DISCORD_CLIENT_SECRET` = OAuth2 Client Secret
- `DISCORD_BOT_TOKEN` = Bot Token (Secret)
- `FRONTEND_URL` = Origin الخاص بـ GitHub Pages فقط، مثال `https://USERNAME.github.io` (بدون اسم المستودع)
- `WORKER_URL` = رابط العامل، مثال `https://valk-api.SUBDOMAIN.workers.dev`

أعد النشر بعد إضافة المتغيرات/الأسرار إذا طلبت لوحة Cloudflare ذلك.

## 3) ربط الواجهة بالعامل
عدّل `public/config.js` وضع رابط Worker الحقيقي في `apiBase` بدلاً من `https://YOUR-WORKER...`.
ثم ارفع التعديل إلى GitHub.

## 4) Discord Developer Portal
في OAuth2 > Redirects أضف بالضبط:
`https://YOUR-WORKER.SUBDOMAIN.workers.dev/auth/callback`
ويجب أن يطابق `WORKER_URL` تماماً.

## 5) إعداد البوت
في `bot/.env`:
- `DISCORD_BOT_TOKEN` = توكن البوت نفسه
- `DISCORD_CLIENT_ID` = Application ID
- `VALK_DASHBOARD_URL` = رابط Worker، بدون `/` في النهاية

ثم أعد تشغيل البوت.

## 6) GitHub Pages
من المستودع > Settings > Pages اختر GitHub Actions كمصدر النشر. سير العمل في `.github/workflows/pages.yml` يبني React/Vite وينشر `dist`.

## تنبيهات
- Cloudflare Workers ليس استضافة Node.js؛ الكود هنا Worker JavaScript أصلي.
- KV يحتاج Namespace ID صحيحاً، وإلا يفشل النشر.
- تسجيل الدخول يستخدم bearer session محفوظاً في المتصفح؛ لا يضع التوكن في رابط الصفحة.
- Worker الحالي ينفذ تسجيل الدخول، حالة البوت، قراءة/حفظ الإعدادات، فحص السيرفر، slowmode، إرسال اختبار، ومزامنة إعدادات البوت.
- بعض وحدات البوت نفسها تعتمد على قدرات Discord وصلاحياته ووجود البوت في السيرفر. حفظ إعداد الوحدة لا يعني أن كل ميزة مبرمجة بالفعل داخل البوت.
- لا تنشر `.env` أو توكنات Discord في GitHub.

## إذا فشل تسجيل الدخول (v3.2)
1. افتح بالمتصفح: `https://رابط-الـWorker/api/health` — يوريك شنو ناقص (كلها true/قيم، ما تظهر أسرار):
   - `kvBound:false` ← KV مو مربوط (راجع `id` بـ`wrangler.toml`).
   - `clientIdValid:false` ← DISCORD_CLIENT_ID لازم أرقام فقط (Application ID).
   - `clientSecretSet:false` ← ضيف DISCORD_CLIENT_SECRET (Client Secret، مو توكن البوت).
   - `workerUrl:null` ← ضيف WORKER_URL (رابط الـWorker بدون / بالنهاية).
   - `redirectUriToAddInDiscord` ← انسخ هذا الرابط بالضبط إلى Discord Developer Portal ← OAuth2 ← Redirects.
2. `FRONTEND_URL` صار الـWorker يقتطع منه الـorigin تلقائياً، بس الأفضل `https://USERNAME.github.io` فقط.
3. تسجيل الدخول صار يشتغل حتى لو Discord قطع `window.opener` (الواجهة تستلم التذكرة بالـpolling)، بعد ما تسمح بالنوافذ المنبثقة.
4. بعد تعديل `worker/index.js` لازم تنشر الـWorker من جديد (`wrangler deploy` أو الصق الكود بـQuick edit من لوحة Cloudflare).
