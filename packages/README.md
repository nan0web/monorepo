# 📦 Пакети Екосистеми NaN•Web (`packages/*`)

> 🇺🇦 Українська · [🇬🇧 English](./README.en.md)

Каталог усіх модулів ядра `@nan0web/*`. Для локальної перевірки будь-якого пакета виконайте `pnpm --filter @nan0web/<pkg> run test:all`. Правила розробки — у [packages/AGENTS.md](./AGENTS.md).

## 🧭 Зміст

- [🧠 Ядро, Типи та Формати (`core`)](#ядро-типи-та-формати-core) (12)
- [💾 Бази Даних, VFS та Синхронізація (`data`)](#бази-даних-vfs-та-синхронізація-data) (9)
- [🔐 Ідентичність, Безпека та Мережа (`auth-comm`)](#ідентичність-безпека-та-мережа-auth-comm) (11)
- [🎨 Універсальний UI (OLMUI) та Адаптери (`ui`)](#універсальний-ui-olmui-та-адаптери-ui) (18)
- [🤖 AI, Інспекція, Тестування та Релізи (`devtools`)](#ai-інспекція-тестування-та-релізи-devtools) (7)
- [💼 Доменні Модулі та Контент (`domain`)](#доменні-модулі-та-контент-domain) (3)

**Легенда статусів:** `🟢 active` — робочий пакет · `🟡 wip` — у активній розробці · `⚪ draft` — заготовка/специфікація · `📝 content` — контентний модуль

## 🧠 Ядро, Типи та Формати (`core`)

Фундаментальні контракти, типізація, моделі даних та парсери без UI-залежностей.

| Модуль | Версія | Статус | CLI | Опис та призначення |
| :--- | :--- | :--- | :--- | :--- |
| **[co](./co)** | `3.6.0` | 🟢 active | — | Доменна модель комунікації, децентралізованої ідентичності та контактів (Message, Chat, Identity). |
| **[core](./core)** | `3.5.1` | 🟢 active | — | Базовий фреймворк додатків (AppCore) зі станом поверх БД, i18n та конекторами інтерфейсів. |
| **[csv0](./csv0)** | `3.6.0` | 🟢 active | — | Парсер формату CSV з FrontMatter (nan0/yaml) для табличних даних з мета-конфігурацією. |
| **[event](./event)** | `3.4.0` | 🟢 active | — | Агностична розширювана система подій з підтримкою контексту для JS-середовищ. |
| **[html](./html)** | `3.4.0` | 🟢 active | — | Утиліти та трансформери HTML для екосистеми NaN•Web. |
| **[logos](./logos)** | `3.4.0` | 🟢 active | — | Логічний хаб суверенних моделей наміру (intent), спостерігача (observer) та ідентичності (Human, I, We). |
| **[markdown](./markdown)** | `3.5.0` | 🟢 active | — | Zero-dependency розширюваний парсер Markdown у структуровані обʼєкти та рендер у HTML/Markdown. |
| **[parser](./parser)** | — | ⚪ draft | — | Заготовка під універсальний пакет парсингу (наразі лише next.md). |
| **[pipeline](./pipeline)** | `3.4.0` | 🟡 wip | — | Абстрактна вузлова архітектура пайплайнів (Node, Pipeline) для NaN•Web. |
| **[transformer](./transformer)** | `3.4.0` | 🟢 active | — | Базовий асинхронний послідовний трансформер даних (encode/decode ланцюжки). |
| **[types](./types)** | `3.4.1` | 🟢 active | — | Фундаментальний zero-dependency набір утиліт типізації, .nan0 формату та парсингу дерев. |
| **[xml](./xml)** | `3.4.0` | 🟢 active | — | Мінімалістичний XML-кодер/декодер без DOM для перетворення між nano-обʼєктами та XML. |

## 💾 Бази Даних, VFS та Синхронізація (`data`)

Агностична документна БД, провайдери сховищ, каталоги та диференціальний деплой.

| Модуль | Версія | Статус | CLI | Опис та призначення |
| :--- | :--- | :--- | :--- | :--- |
| **[catalog](./catalog)** | `3.4.0` | 🟡 wip | — | Універсальний рушій каталогів (фільтрація, пошук, CatalogEngine) для веб- та React-інтерфейсів. |
| **[catalog-watch](./catalog-watch)** | `3.4.0` | 🟡 wip | — | Легковагий пакет підписки на зміни каталогів через HTTP HEAD + ETag. Zero-State Server, Pull-based Catalog Subscription. |
| **[db](./db)** | `3.6.1` | 🟢 active | — | Агностична документна база даних та VFS-роутер (mount, attach, гідрація моделей, .nan0). |
| **[db-browser](./db-browser)** | `3.5.1` | 🟢 active | — | Браузерний клієнт-розширення @nan0web/db для роботи з документами через HTTP. |
| **[db-fs](./db-fs)** | `3.6.4` | 🟢 active | — | Файловий провайдер @nan0web/db поверх node:fs для монорепо-інструментів та серверного збереження. |
| **[db-redis](./db-redis)** | — | ⚪ draft | — | Запланований Redis-провайдер для @nan0web/db (поки що лише специфікація в next.md). |
| **[db-server](./db-server)** | `3.4.0` | 🟢 active | `nan0db` | HTTP REST API сервер для @nan0web/db із вбудованим Web File Explorer. |
| **[store](./store)** | `3.4.0` | 🟡 wip | `nan0store` | Глобальний App Store та реєстр додатків екосистеми NaN•Web (StoreBuilderApp, StoreRegistryModel). |
| **[sync](./sync)** | `3.4.0` | 🟢 active | `nan0sync`, `nan0-sync` | Диференціальний рушій синхронізації та деплою сайтів (MD5-маніфести, атомарні локи, Git-валідація). |

## 🔐 Ідентичність, Безпека та Мережа (`auth-comm`)

Автентифікація, криптографія, сховище секретів, HTTP, пошта та комунікації.

| Модуль | Версія | Статус | CLI | Опис та призначення |
| :--- | :--- | :--- | :--- | :--- |
| **[auth](./auth)** | `3.4.0` | 🟡 wip | — | Протокол суверенної ідентичності та авторизації (видача токенів, scopes, посередництво між User та App). |
| **[auth-browser](./auth-browser)** | `3.4.0` | 🟢 active | — | Браузерний клієнт автентифікації (пароль, соцмережі, токени та захищені маршрути). |
| **[auth-core](./auth-core)** | `3.4.0` | 🟢 active | — | Базові крипто- й auth-примітиви (User, Role, Membership, AccessControl, Ed25519 Token/Crypto). |
| **[auth-node](./auth-node)** | `3.4.0` | 🟢 active | `nan0auth` | Автономний Node.js-сервер авторизації без сторонніх фреймворків (signup, токени, RBAC, rate limiting). |
| **[comment](./comment)** | `3.4.0` | 🟡 wip | — | Універсальний OLMUI-оверлей для коментарів, QA-аудиту та анотацій сторінок із привʼязкою до URL. |
| **[http](./http)** | `3.4.0` | 🟢 active | — | Базові агностичні HTTP-класи та контракти для NaN•Web. |
| **[http-node](./http-node)** | `3.4.0` | 🟢 active | — | Полегшений HTTP/HTTP2 клієнт і сервер для Node.js на нативних модулях із роутером і middleware. |
| **[mail](./mail)** | `3.4.0` | 🟢 active | — | Типобезпечний поштовий хелпер поверх nodemailer і nano-формату для різних каналів доставки. |
| **[news](./news)** | `3.4.0` | 🟡 wip | `nan0news` | Автономний агрегатор CnAI-новин (HackerNews, Reddit, Twitter) без API-ключів на базі OLMUI. |
| **[rss](./rss)** | `3.4.0` | ⚪ draft | — | Заготовка пакета RSS-стрічок (наразі лише package.json і next.md). |
| **[vault](./vault)** | `0.2.0` | 🟢 active | `nan0vault`, `skarb`, `vault` | Автономне локальне стеганографічне сховище паролів і секретів (scrypt + AES-256-GCM/ChaCha20). |

## 🎨 Універсальний UI (OLMUI) та Адаптери (`ui`)

UI-ядро, адаптери для терміналу, вебу, чату, голосу, іконки та локалізація.

| Модуль | Версія | Статус | CLI | Опис та призначення |
| :--- | :--- | :--- | :--- | :--- |
| **[editor](./editor)** | `3.4.0` | 🟢 active | — | Чисте логічне ядро редактора (EditorModel, ModalStack, PersistenceManager) без UI-залежностей. |
| **[i18n](./i18n)** | `3.4.1` | 🟢 active | `i18n`, `nan0i18n` | Zero-dependency i18n-інструментарій за принципом «тексти тільки з моделей» (createT, валідація словників). |
| **[icons](./icons)** | `3.4.0` | 🟢 active | — | Фреймворк-агностичні SVG-іконки (екстракція з react-icons на етапі білду без runtime-залежності). |
| **[ui](./ui)** | `3.5.0` | 🟢 active | — | Ядро агностичного OLMUI-фреймворку з набором доменних моделей (HeaderModel, інтенції, форми). |
| **[ui-cgi](./ui-cgi)** | — | ⚪ draft | — | Експериментальний CGI-адаптер вводу (src/InputAdapter.js, next.md). |
| **[ui-chat](./ui-chat)** | `3.4.0` | ⚪ draft | — | Адаптер візуалізації діалогів/чату для OLMUI (VisualAdapter.js, docs/seed.md). |
| **[ui-cli](./ui-cli)** | `3.5.2` | 🟢 active | `nan0cli0`, `nan0cli`, `nan0gallery` | Канонічний термінальний CLI-адаптер OLMUI (bootstrapApp, інтерактивні форми/промпти, 5-char gutter). |
| **[ui-lit](./ui-lit)** | `3.4.0` | 🟢 active | — | Універсальний Web Components UI Kit (26 компонентів) на базі Lit для OLMUI. |
| **[ui-next](./ui-next)** | `3.4.0` | 🟡 wip | — | Адаптер Next.js App Router для екосистеми OLMUI з пісочницею play/. |
| **[ui-payload](./ui-payload)** | `3.5.1` | 🟢 active | — | Набір UI-компонентів для адмін-панелі Payload CMS (ImageCell, MapCell, BooleanCell, richtext). |
| **[ui-react](./ui-react)** | `3.4.0` | 🟢 active | `nan0play` | Zero-dependency React UI-бібліотека з підтримкою SSG/SSR, dot-notation та doc prop патерном. |
| **[ui-react-bootstrap](./ui-react-bootstrap)** | `3.4.0` | 🟢 active | — | Бібліотека UI-компонентів на React 19 + Bootstrap 5 з OlmuiInspector та Interface Welding. |
| **[ui-robo](./ui-robo)** | `3.4.0` | ⚪ draft | — | Адаптер верифікації робототехнічних дій для OLMUI (VisualAdapter.js, docs/seed.md). |
| **[ui-swift](./ui-swift)** | — | ⚪ draft | — | Запланований нативний Swift UI-адаптер (лише next.md і seed.md). |
| **[ui-telegram](./ui-telegram)** | — | ⚪ draft | — | Заготовка Telegram UI-адаптера (src/Adapter.js, next.md). |
| **[ui-tui](./ui-tui)** | — | ⚪ draft | — | Резервна директорія під Terminal UI (TUI) адаптер (порожня заготовка). |
| **[ui-voice](./ui-voice)** | `3.4.0` | ⚪ draft | — | Адаптер голосового вводу/верифікації для OLMUI (VisualAdapter.js, architecture.md). |
| **[ui-web](./ui-web)** | `3.4.0` | 🟡 wip | — | Базові веб-утиліти UI (document.js) для NaN•Web. |

## 🤖 AI, Інспекція, Тестування та Релізи (`devtools`)

LLM-абстракції, аудит архітектури, TDD-інструменти, PM-as-Code та телеметрія.

| Модуль | Версія | Статус | CLI | Опис та призначення |
| :--- | :--- | :--- | :--- | :--- |
| **[ai](./ai)** | `3.7.1` | 🟢 active | `nan0ai` | Архітектурне ядро ШІ для екосистеми NaN0Web (LLM provider abstraction, векторний пошук, MCP). |
| **[changelog](./changelog)** | `3.4.0` | 🟢 active | — | Типізований API для парсингу, валідації та генерації CHANGELOG.md у форматі Keep a Changelog. |
| **[inspect](./inspect)** | `3.11.1` | 🟢 active | `nan0inspect` | Zero-Hallucination архітектурний інспектор, аудит якості, автовідновлення (--fix) та MCP-сервер. |
| **[log](./log)** | `3.4.0` | 🟢 active | — | Кросплатформний логер (Logger, NoLogger, NoConsole) з рівнями, іконками та стрімінгом. |
| **[release](./release)** | `3.9.1` | 🟢 active | `nan0release`, `release`, `serve` | Рушій PM-as-Code: Git-native, GPG-підписані, test-driven релізи та контрактні .spec.js тести. |
| **[telemetry](./telemetry)** | `3.4.0` | 🟢 active | — | Шар обсервабільності: збір і агрегація O(1)-метрик та бенчмарків із @nan0web/db. |
| **[test](./test)** | `3.4.0` | 🟢 active | `nan0test` | Утиліти тестування в Node.js та побудови верифікованих ProvenDocs/датасетів для LLM. |

## 💼 Доменні Модулі та Контент (`domain`)

Прикладні пакети для фінансів, освіти та медіа-матеріалів.

| Модуль | Версія | Статус | CLI | Опис та призначення |
| :--- | :--- | :--- | :--- | :--- |
| **[finance](./finance)** | `3.4.0` | 🟢 active | — | Фінансові розрахунки, кредитно-банківська логіка та форматування валют/діапазонів (вкл. податки України). |
| **[learn](./learn)** | — | ⚪ draft | — | Заготовка освітнього модуля (містить лише next.md та seed.md). |
| **[vlog](./vlog)** | — | 📝 content | — | Контент-репозиторій серій NaN•Web Vlog: сценарії, слайди та роадмапи випусків. |

---
> Згенеровано автоматично скриптом [bin/indexator.js](../bin/indexator.js) (`pnpm run test:index`) · Модулів у каталозі: **60**
