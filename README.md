# 🌿 Toza Hudud — Chiqindi va Sanitar Tozalash Tizimi

Aholi murojaatlarini qabul qilish, chiqindi tozalash jarayonini monitoring qilish va xodimlarni boshqarish uchun avtomatlashtirilgan axborot tizimi.

---

## 🏛️ Tizim Arxitekturasi

* **Backend:** NestJS (TypeScript), TypeORM, PostgreSQL, Redis, Socket.IO
* **Frontend:** React (Vite, TypeScript), Material UI (MUI), Recharts, Leaflet (OpenStreetMap)
* **Telegram Bot:** Telegraf / node-telegram-bot-api (Aholi va Xodimlar uchun)
* **Konteynerizatsiya:** Docker & Docker Compose

---

## 👥 Tizim Rollari (RBAC)

1. **Aholi / Fuqaro (Telegram Bot):**
   * Chiqindi toshib ketgan joy rasmini va lokatsiyasini (Telegram WebApp orqali yoki mahalla bo'yicha) yuborish.
   * Murojaat holatini real-time kuzatish.
   * Xodim tozalagandan keyingi natijaviy suratni ko'rish.

2. **Xodim / Haydovchi (Telegram Bot / Mobile):**
   * O'ziga biriktirilgan tozalash vazifalarini qabul qilish.
   * Manzilga borib tozalash va faqat **tozalangan holatdagi rasmni (After-photo)** yuklab vazifani yakunlash.

3. **Dispetcher / Operator (Web Panel):**
   * Tushgan barcha murojaatlarni saralash, brigadalarga biriktirish.
   * Xodim yuklagan natijaviy rasmni tekshirib, murojaatni yopish.

4. **Rahbar / SuperAdmin (Web Panel):**
   * Tumanlar va Mahallalarni boshqarish (qo'shish, tahrirlash).
   * Muammolar xaritasi (Heatmap va klasterlar).
   * Tahliliy statistika va xodimlar KPI ko'rsatkichlari.

---

## 🚀 Ishga Tushirish (Dastlabki Bosqich)

1. Muhit parametrlarini nusxalash:
   ```bash
   cp .env.example .env
   ```
2. Ma'lumotlar bazasi va Redis konteynerlarini ko'tarish:
   ```bash
   docker compose up -d
   ```

---

## Production eslatmalari

- `JWT_SECRET` majburiy: productionda o‘rnatilmasa server ishga tushmaydi. Repoda ilgari yozilgan qiymatdan foydalanmang, yangi tasodifiy kalit yarating.
- `DB_SYNCHRONIZE`: productionda baza sxemasi avtomatik o‘zgarmaydi. Bo‘sh bazada jadvallarni yaratish uchun uni bir marta `true` qilib ishga tushiring va keyin olib tashlang.
- `ALLOWED_ORIGINS`: frontend manzil(lar)ini vergul bilan yozing. Bo‘sh qoldirilsa, istalgan sayt API ga brauzerdan murojaat qila oladi.
- Ochiq `/api/public/track` endi to‘liq telefon raqamni talab qiladi.
- `npm test` (backend papkasida) loyihani build qilib, barcha `*.spec.ts` testlarini ishga tushiradi.
