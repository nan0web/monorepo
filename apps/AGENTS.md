---
fractal: "apps"
layer: "L3"
locale: "uk"
parent: "../AGENTS.md"
intent: "Протокол додатків NaN•Web (ModelAsApp, CLI/Web/Chat адаптери) та межа ізоляції 3rdparty/*"
statuses:
  - id: active
    badge: "🟢 active"
    label: "робочий додаток"
    label_en: "production-ready app"
  - id: wip
    badge: "🟡 wip"
    label: "у активній розробці"
    label_en: "work in progress"
  - id: draft
    badge: "⚪ draft"
    label: "заготовка/специфікація"
    label_en: "draft / specification"
sections:
  - id: triad
    title: "🔺 Системна Тріада (`triad`)"
    title_en: "🔺 System Triad (`triad`)"
    subtitle: "Базові інструменти дистрибуції контенту, мовної трансформації та керування релізами."
    subtitle_en: "Core tools for content distribution, text transformation, and release management."
  - id: platform
    title: "🏛️ Платформні Додатки (`platform`)"
    title_en: "🏛️ Platform Applications (`platform`)"
    subtitle: "Ключові сервіси, рушії рендерингу, AI-асистенти та інфраструктурні додатки NaN•Web."
    subtitle_en: "Key services, rendering engines, AI assistants, and infrastructure apps of NaN•Web."
  - id: apps
    title: "🌱 Прикладні та Експериментальні (`apps`)"
    title_en: "🌱 Applied & Experimental (`apps`)"
    subtitle: "Комунікаційні, освітні та демонстраційні додатки."
    subtitle_en: "Communication, educational, and demonstration apps."
---

# 🚀 Додатки NaN•Web (`apps/*`, $L_3$)

> [!CRITICAL]
> **ОБОВ'ЯЗКОВИЙ СТАРТ СЕСІЇ (BEFORE ANY OTHER ACTION):**
> 1. **Мова:** Усі думки та відповіді користувачу — **ВИКЛЮЧНО українською мовою** (`locale: uk`).
> 2. **Перша дія:** Першим же викликом прочитай `read_file('../AGENTS.md')` (правила платформи `nan.web` $L_2$, `src` $L_1$, `7iOS` $L_0$).
> 3. **Без цього старту продовжувати роботу заборонено.**

## ⚡ Інваріанти Додатків ($L_3$)

1. Кожен суверенний додаток будується як композиція `ModelAsApp` (CLI / демони) та OLMUI-адаптерів (`ui-cli`, `ui-lit`, `ui-react`, `ui-chat`).
2. Збірка та запуск CLI відбуваються через `bootstrapApp(AppModel, options)` у `bin/*.js`.
3. **Межа суверенітету `3rdparty/`:** Директорія `./3rdparty/*` містить комерційні та зовнішні проєкти з **власними окремими Git-репозиторіями** та `pnpm-workspace.yaml`. Вони зберігають Git- і package-ізоляцію, але **можуть наслідувати правила платформи NaN•Web** через [`./3rdparty/AGENTS.md`](./3rdparty/AGENTS.md).

## 🧪 Протокол Перевірки Додатків ($L_3$)

- `pnpm --filter <app_name> run release:spec` — перевірка TDD-контракту поточного релізу.
- `pnpm --filter <app_name> run test:all` та `pnpm --filter <app_name> run release:validate` — повна прийомка.

## 🚫 ЗАБОРОНЕНО ($L_3$)

- Вбудовувати бізнес-логіку в `bin/*.js` (там дозволено лише ініціалізацію `bootstrapApp` та інжекцію портів).

## 🗂 Лінивий Індекс Додатків (`apps/*`)

- **Повний каталог додатків:** [`./README.md`](./README.md).
- **Системна Тріада:** [`./share.app/AGENTS.md`](./share.app/AGENTS.md) (`visnyk` — медіа-хаб та дистрибуція), `./mova.app` (`mova` — трансформація мови/аудіо), `./release.app` (`dilo` — PM-as-Code).
- **Платформні додатки:** `./nan0web.app`, `./llimo.app`, `./auth.app`, `./editor.app`, `./learn.app`, `./communication.app`, `./hosting.app`, `./payload_cms.app`.
- **Комерційні та зовнішні проєкти (окремі Git-репо):** [`./3rdparty/AGENTS.md`](./3rdparty/AGENTS.md).
