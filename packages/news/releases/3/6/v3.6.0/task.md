---
version: 3.6.0
type: feature
status: planning
locale: uk
models:
  - ContentPageModel
  - PipelineConfigModel
  - SourceAdapter
  - NewsPipeline
  - MarkdownPublisher
  - GitPublisher
  - IncrementalBuilder
  - ContentValidator
---

# 🚀 Mission: Єдиний гнучкий парсер-конвеєр та Content-as-Code ядро (@nan0web/news v3.6.0)

## 🏁 Overview (Огляд)
Уніфікація збору, фільтрації, AI-трансформації, валідації та GitOps-публікації новин для різних вебпроєктів і новинних порталів у єдиному пакеті `@nan0web/news`. Замість окремих парсерів у різних репозиторіях формується один гнучкий конфігурований пайплайн (`NewsPipeline`), де джерела, кроки трансформації та публікація описуються декларативно.

## 👥 User Stories (Сценарії)
- Як оператор/редактор новинного чи контентного сайту, я хочу налаштувати джерела та кроки пайплайна в конфігу (`sources.yaml` / `pipeline.yaml`), щоб новини автоматично збиралися, дедуплікувалися, трансформувалися і публікувалися в `public/data/.../README.md` без адмінки.
- Як адміністратор через GitLab/GitHub, я хочу видалити небажану новину через `git rm`, щоб інкрементальний SSG автоматично прибрав її з сайту та індексів.

## 🏗 Data-Driven Architecture (Моделювання)
Усі моделі наслідують `Model` / `ModelAsApp`, працюють виключно через `this.$db` (`@nan0web/db`) без `node:fs`/`node:path` у домені:
- `ContentPageModel` — базовий контракт `Model-as-Schema` (`id`, `lang`, `section`, `type`, `slug`, `title`, `description`, `date`, `sourceUrl`, `tags`, `authors`, `status`, `content`).
- `PipelineConfigModel` — декларативна схема конвеєра (`sources`, `filters`, `transforms`, `publish`).
- `SourceAdapter` — поліморфний порт (`RssAdapter`, `TelegramAdapter`, `YouTubeAdapter`, `WebAdapter`).
- `NewsPipeline` — оркестратор кроків (`fetch → SemanticRouter/dedup → transform → MarkdownPublisher → GitPublisher`).
- `MarkdownPublisher` — запис у `data/<lang>/<section>/<YYYY>/<MM>/<DD>/<slug>/README.md` + динамічні індекси (`README.md`) + `feed.xml`.
- `GitPublisher` — GitOps автокоміт/пуш (`--dry-run` first).
- `IncrementalBuilder` — інкрементальна збірка SSG (`@nan0web/markdown`, перезбирання змінених за `git diff` + індексів, підтримка тем сайту).
- `ContentValidator` — Zero-Hallucination валідатор Frontmatter, AST `@nan0web/markdown`, мовної чистоти та відносних посилань.

## 🎯 Scope (Задачі)
- [ ] Реалізувати `ContentPageModel` та `PipelineConfigModel` (Model-as-Schema).
- [ ] Реалізувати порт `SourceAdapter` та базові адаптери (`RssAdapter`, `TelegramAdapter`, `YouTubeAdapter`, `WebAdapter`).
- [ ] Реалізувати `NewsPipeline` з інтеграцією `SemanticRouter` (`MatrixLoader`, 72h дедуплікація).
- [ ] Реалізувати `MarkdownPublisher` (канонічні `README.md`, динамічні лічильники розділів, `feed.xml`).
- [ ] Реалізувати `GitPublisher` (`--dry-run` + атомарний GitOps) та `IncrementalBuilder` + `ContentValidator`.

## 📁 Target Files (`targetFiles`)
> Змінювати лише перелічені файли. Будь-який вихід за межі списку — лише з явним обґрунтуванням у `user.md`.
- `[NEW]` `src/domain/ContentPageModel.js`, `src/domain/PipelineConfigModel.js`
- `[NEW]` `src/sources/SourceAdapter.js`, `src/sources/RssAdapter.js`, `src/sources/TelegramAdapter.js`, `src/sources/YouTubeAdapter.js`, `src/sources/WebAdapter.js`
- `[NEW]` `src/pipeline/NewsPipeline.js`
- `[NEW]` `src/publish/MarkdownPublisher.js`, `src/publish/GitPublisher.js`
- `[NEW]` `src/ssg/IncrementalBuilder.js`, `src/validate/ContentValidator.js`
- `[MODIFY]` `src/domain/index.js`, `package.json`
- `[MODIFY]` `releases/3/6/v3.6.0/task.spec.js`, `releases/3/6/v3.6.0/user.md`

## ✅ Acceptance Criteria (DoD)
- [ ] Контрактні тести `releases/3/6/v3.6.0/task.spec.js` (In-Memory `@nan0web/db`) проходять (Green).
- [ ] `pnpm run test:all` та `pnpm run inspect` (`nan0inspect domain`) проходять без порушень TLI та Model-as-Schema.
- [ ] Уся бізнес-логіка працює без `node:fs` / `node:path` у доменних моделях.
