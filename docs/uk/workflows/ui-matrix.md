---
description: Каталог UI-пакетів (packages/ui-*) та їх проєкція на 03-model/ui-matrix/ → 05-build/ui/
---

# UI Matrix — Каталог `packages/ui-*` (OLMUI)

> **Призначення:** Єдиний верифікований індекс усіх **13** директорій `packages/ui-*` у монорепо `nan.web` із привʼязкою до проєкцій **CoCoDev v2** (`03-model/ui-matrix/` → `05-build/ui/`).
> **Ядро (без дефісу):** `@nan0web/ui` (`packages/ui`) — базові інтерфейси, інтенції та адаптери (`InputAdapter`, `OutputAdapter`, `VisualAdapter`, `show`, `ask`, `log`, `progress`, `render`, `result`).
> **Резерв:** `ui-tui` згадується в `packages/README.md`, але директорія на диску відсутня.

---

## 1. Повний каталог `packages/ui-*` (13 пакетів)

| Директорія | Пакет (`package.json`) | Версія | Проєкція `ui-matrix/` | Статус | Призначення та ключовий експорт |
| :--- | :--- | :---: | :--- | :---: | :--- |
| **`ui-cli`** | `@nan0web/ui-cli` | `3.5.3` | `cli` | ✅ | Канонічний CLI OLMUI-адаптер (`bootstrapApp`, `ModelAsApp`, `App`, `CLiInputAdapter`, `OutputAdapter`, `CLI`, `runGenerator`). |
| **`ui-cgi`** | *(без `package.json`)* | — | `cli` *(TUI)* | 📝 | Чернетка інтерактивних термінальних форм (`CGIInputAdapter` на `blessed`, `src/InputAdapter.js`). |
| **`ui-chat`** | `@nan0web/ui-chat` | `3.4.0` | `chat` | 🔧 | Візуальний адаптер верифікації діалогів `[BOT]`/`[USER]` (`./testing`: `VisualAdapter`; `src/index.js` відсутній на диску). |
| **`ui-telegram`** | *(без `package.json`)* | — | `chat` | 📝 | Чернетка Telegram Bot API адаптера (`TelegramAdapter`, `src/Adapter.js` на `node-telegram-bot-api`). |
| **`ui-web`** | `@nan0web/ui-web` | `3.4.0` | `web` / `adapter` | ✅ | Базові веб-утиліти для NaN•Web (`normalizeDocumentUrl`). |
| **`ui-lit`** | `@nan0web/ui-lit` | `3.4.0` | `web` | ✅ | Універсальний UI-kit на Lit Web Components (26 компонентів: `UIAlert`, `UIButton`, `UIInput`, `UISelect`, `UIForm` тощо). |
| **`ui-react`** | `@nan0web/ui-react` | `3.4.0` | `web` | ✅ | React UI-бібліотека з SSG/SSR (`Element`, `UIReact`, `UIRoot`, `UIProvider`, `useUI`, `Theme`, `tokens`, `Blocks`, bin `nan0play`). |
| **`ui-react-bootstrap`** | `@nan0web/ui-react-bootstrap` | `3.4.0` | `web` | ✅ | Інтеграція React 19 + Bootstrap 5 (`Button`, `Input`, `Header`, `Footer`, `Modal`, `TreeView`, `Autocomplete`, `Sandbox`, `BootstrapTheme`, `OlmuiInspector`). |
| **`ui-next`** | `@nan0web/ui-next` | `3.4.0` | `web` | ✅ | Next.js App Router адаптер для OLMUI (`useOlmuiGenerator`, `OlmuiAdapter`, `OlmuiForm`, `OlmuiShow`, `OlmuiProgress`, `NextUiRoot`, `ServerElement`, `ClientAppLoader`). |
| **`ui-payload`** | `@nan0web/ui-payload` | `3.5.1` | `web` *(CMS admin)* | ✅ | UI-компоненти та адаптери для Payload CMS (`fromNan0Html`, `inventoryNan0Html`, `Nan0HTMLFeature`, `accessFor`, `publicAccess`, `CollectionBuilder`, `buildCollectionsFromModels`). |
| **`ui-swift`** | *(без `package.json`)* | — | `mobile` | 📝 | Чернетка-специфікація нативного Apple адаптера (iOS/macOS/visionOS, `JavaScriptCore` + `SwiftUI`: `IntentBridge`, `SwiftAdapter`, `ComponentFactory`). |
| **`ui-voice`** | `@nan0web/ui-voice` | `3.4.0` | `adapter` *(voice)* | ✅ | Адаптер верифікації голосових сценаріїв через текстові транскрипти (`VisualAdapter`). |
| **`ui-robo`** | `@nan0web/ui-robo` | `3.4.0` | `adapter` *(robo)* | ✅ | Адаптер верифікації дій/сенсорів робототехніки без заліза (`VisualAdapter`). |

**Умовні позначення:**
- ✅ — робочий пакет із `package.json` та експортами.
- 🔧 — частковий стан (перевірити точку входу перед інтеграцією).
- 📝 — чернетка / специфікація без `package.json`.

---

## 2. Зведена мапа `03-model/ui-matrix/` → `05-build/ui/`

| Проєкція CoCoDev | Пакети | Призначення шару |
| :--- | :--- | :--- |
| **`adapter`** | `@nan0web/ui`, `ui-web`, `ui-voice`, `ui-robo` | Спільні адаптери та модальна верифікація (`VisualAdapter`) |
| **`cli`** | `ui-cli`, `ui-cgi` *(draft)* | Термінальні команди (`ModelAsApp`) та інтерактивні форми |
| **`chat`** | `ui-chat`, `ui-telegram` *(draft)* | Діалогові сценарії, боти, текстові канали |
| **`web`** | `ui-web`, `ui-lit`, `ui-react`, `ui-react-bootstrap`, `ui-next`, `ui-payload` | Веб-інтерфейси, Web Components, SSR/SSG, CMS admin |
| **`mobile`** | `ui-swift` *(draft)* | Нативні мобільні/десктопні клієнти Apple |

---

## 3. Повʼязані документи
- [cocodev.md](./cocodev.md) — універсальне дерево 7 кроків CoCoDev v2.
- [app-pipeline.md](./app-pipeline.md) — конвеєр розробки додатків із проєкціями `ui-matrix/`.
- [ui-cli-standards.md](./ui-cli-standards.md) — стандарти CLI-інтерфейсів.
