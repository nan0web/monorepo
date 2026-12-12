---
fractal: "packages"
layer: "L3"
locale: "uk"
parent: "../AGENTS.md"
intent: "Протокол пакетів ядра @nan0web/* (чисті контракти, .d.ts, ProvenDocs)"
statuses:
  - id: active
    badge: "🟢 active"
    label: "робочий пакет"
    label_en: "production-ready package"
  - id: wip
    badge: "🟡 wip"
    label: "у активній розробці"
    label_en: "work in progress"
  - id: draft
    badge: "⚪ draft"
    label: "заготовка/специфікація"
    label_en: "draft / specification"
  - id: content
    badge: "📝 content"
    label: "контентний модуль"
    label_en: "content module"
sections:
  - id: core
    title: "🧠 Ядро, Типи та Формати (`core`)"
    title_en: "🧠 Core, Types & Formats (`core`)"
    subtitle: "Фундаментальні контракти, типізація, моделі даних та парсери без UI-залежностей."
    subtitle_en: "Fundamental contracts, typing, data models, and parsers with zero UI dependencies."
  - id: data
    title: "💾 Бази Даних, VFS та Синхронізація (`data`)"
    title_en: "💾 Databases, VFS & Sync (`data`)"
    subtitle: "Агностична документна БД, провайдери сховищ, каталоги та диференціальний деплой."
    subtitle_en: "Agnostic document DB, storage providers, catalogs, and differential deployment."
  - id: auth-comm
    title: "🔐 Ідентичність, Безпека та Мережа (`auth-comm`)"
    title_en: "🔐 Identity, Security & Network (`auth-comm`)"
    subtitle: "Автентифікація, криптографія, сховище секретів, HTTP, пошта та комунікації."
    subtitle_en: "Authentication, cryptography, secret vault, HTTP, mail, and communications."
  - id: ui
    title: "🎨 Універсальний UI (OLMUI) та Адаптери (`ui`)"
    title_en: "🎨 Universal UI (OLMUI) & Adapters (`ui`)"
    subtitle: "UI-ядро, адаптери для терміналу, вебу, чату, голосу, іконки та локалізація."
    subtitle_en: "UI core, adapters for CLI, Web, Chat, Voice, icons, and localization."
  - id: devtools
    title: "🤖 AI, Інспекція, Тестування та Релізи (`devtools`)"
    title_en: "🤖 AI, Inspection, Testing & Releases (`devtools`)"
    subtitle: "LLM-абстракції, аудит архітектури, TDD-інструменти, PM-as-Code та телеметрія."
    subtitle_en: "LLM abstractions, architecture auditing, TDD tools, PM-as-Code, and telemetry."
  - id: domain
    title: "💼 Доменні Модулі та Контент (`domain`)"
    title_en: "💼 Domain Modules & Content (`domain`)"
    subtitle: "Прикладні пакети для фінансів, освіти та медіа-матеріалів."
    subtitle_en: "Applied packages for finance, education, and media content."
---

# 📦 Пакети Ядра NaN•Web (`packages/*`, $L_3$)

> [!CRITICAL]
> **ОБОВ'ЯЗКОВИЙ СТАРТ СЕСІЇ (BEFORE ANY OTHER ACTION):**
> 1. **Мова:** Усі думки та відповіді користувачу — **ВИКЛЮЧНО українською мовою** (`locale: uk`).
> 2. **Перша дія:** Першим же викликом прочитай `read_file('../AGENTS.md')` (правила платформи `nan.web` $L_2$, `src` $L_1$, `7iOS` $L_0$).
> 3. **Без цього старту продовжувати роботу заборонено.**

## ⚡ Інваріанти Пакетів Ядра ($L_3$)

1. Кожен пакет `@nan0web/*` має чистий контракт типів (`types/index.d.ts` з `tsc`), верифіковану документацію `src/README.md.js` (ProvenDocs) та ізольований домен без зайвих зовнішніх залежностей.
2. Публічний API експортується явно через `package.json` (`exports` / `main`).

## 🧪 Протокол Перевірки Пакетів ($L_3$)

- `pnpm --filter @nan0web/<pkg> run test:all` (`build` + `test` + `test:docs` + `inspect` + `knip`).

## 🚫 ЗАБОРОНЕНО ($L_3$)

- Ламати зворотну сумісність експортів `package.json` без міграції залежних пакетів.
- Залишати неекспортовані або мертві файли (перевіряється через `knip --production`).

## 🗂 Лінивий Індекс Пакетів (`packages/*`)

- Повний каталог пакетів: [`./README.md`](./README.md) (ядро `core`, `types`, `db`, `db-fs`, `i18n`, `ui*`, `inspect`, `release`, `ai`).
