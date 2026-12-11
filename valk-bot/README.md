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
