# Valk Discord Bot — Setup & Run Guide

## 1. إنشاء البوت والحصول على التوكن (Create Your Discord Bot)
1. افتح بوابة مطوري ديسكورد: https://discord.com/developers/applications
2. اضغط **New Application** واكتب الاسم `Valk` ثم **Create**.
3. من قسم **General Information** انسخ **Application ID** (هذا هو `DISCORD_CLIENT_ID`).
4. من قسم **OAuth2**:
   - انسخ **Client Secret** (اضغط Reset Secret — هذا هو `DISCORD_CLIENT_SECRET`).
   - في **Redirects** أضف روابط العودة الخاصة بلوحة التحكم:
     - `https://ais-dev-ox2jok4qkoiwlc6r2nkfin-1016333629695.europe-west2.run.app/auth/callback`
     - `https://ais-pre-ox2jok4qkoiwlc6r2nkfin-1016333629695.europe-west2.run.app/auth/callback`
5. من قسم **Bot**:
   - اضغط **Reset Token** وانسخ التوكن (هذا هو `DISCORD_BOT_TOKEN`). لا تشاركه أبداً مع أي شخص.
   - فعّل خيارات **Privileged Gateway Intents** التالية ثم احفظ:
     - **SERVER MEMBERS INTENT**
     - **MESSAGE CONTENT INTENT**

## 2. تشغيل البوت (Run the Bot)
```bash
cd bot
cp .env.example .env
# ضع التوكن و Client ID داخل ملف .env
npm install
npm start
```


## بطاقات الأونو (من ديسكورد)
البوت يلعب أونو بالدك الرسمي الكامل (108 ورقة: 0–9، Skip، Reverse، +2، Wild، Wild +4) ويعرض كل ورقة كصورة من الإيموجي اللي رفعتها على Discord.

**طريقتين للتعرّف على البطاقات (تشتغلان معاً):**
1. **تلقائي:** ارفع البطاقات كـ *Application Emojis* (Developer Portal ← تطبيقك ← Emojis). البوت يجيبها عند التشغيل ويطابق الأسماء تلقائياً، مثل `red_5` أو `uno_red_5` أو `r5` أو `wild_draw4` أو `blue_skip` أو `green_draw2` أو `yellow_reverse`.
2. **يدوي:** انسخ `uno-cards.example.json` باسم `uno-cards.json` وحط الـIDs. هذا الملف يتغلب على الاكتشاف التلقائي.

عند التشغيل يطبع البوت: `UNO cards recognized: 54/54` وإذا ناقص شي يكتب أسماء البطاقات الناقصة. أي بطاقة غير معرّفة تظهر بشكل نصي بديل (🟥 5) بدل الصورة.
