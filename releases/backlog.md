# 📋 Беклог покращень конвеєра та інтеграцій LLiMo (v3.2.0)

Цей документ фіксує довгострокові завдання, покращення та варіанти масштабування архітектури LLiMo, які будуть реалізовані у наступних релізах.

---

## 1. Динамічне сканування пакетів (Package-Driven Instructions)

### Опис:

У майбутньому, замість читання Frontmatter з файлів воркфлоу, конвеєр має повністю автоматично підтягувати інструкції та інспектори через сканування монорепозиторію.
Кожен окремий інструментальний пакет (наприклад, `@nan0web/i18n` чи `@nan0web/inspect`) у своєму файлі `nan0web.nan0` або `package.json` реєструє:

- Які саме інструкції (з файлів `docs/uk/instructions.md`) інтегрувати у контекст ШІ для відповідних фаз.
- Які саме інспектори запускати.

### Чому це корисно:

- Забезпечує 100% модульність — додавання нового пакету в екосистему автоматично оновлює поведінку ШІ без зміни ядра LLiMo.

---

## 2. Dynamic Caching & Indexing (Динамічне кешування та індекси)

### Опис:

Оскільки контекст при кожному виклику ШІ містить багато великих файлів (специфікації, системні промпти тощо), необхідно реалізувати:

- Кешування контексту за допомогою API провайдерів (наприклад, Anthropic Prompt Caching або Cerebras cache).
- Локальні індекси векторної бази знань (RAG) для вибіркового підтягування документації, замість ін'єкції всього `project.md` цілком.

---

## 3. Оптимізація та розширення самолікування (Self-Healing Loops)

- **Докладніші звіти про помилки**: Надавати ШІ не просто stdout/stderr тестів, а структурований JSON з конкретними рядками коду, які спричинили падіння збірки.
- **Багатокрокове самолікування**: Дозволити ШІ робити точкові виправлення кількох файлів паралельно у межах однієї ітерації TDD.

# Архітектурний План: Data-Driven OLMUI Маніфести ($content, $access), Мультіінтерфейсна Трансляція та Клікабельні Реліз-Статуси

> **Статус:** Затверджений Архітектурний Стандарт (v3.7.0)  
> **Область дії:** Маніфести `_.nan0`, `config.nan0`, глобальний модуль авторизації `@nan0web/auth` (`$access`), інтерфейсна трансляція (CLI / Web / Mobile / Desktop / Voice / Robot / API Payload) та статусний маркер `releases/README.md`.

---

## 1. Схема Data-Driven Маніфестів (`$content`, `$access`)

`$content` — це налаштування контенту (шаблон або структура шаблону), тоді як `content` — це значення для моделі `content` у документах (сторінках, екранах), яке може існувати в шаблоні або бути проігнорованим, якщо шаблон через `$content` не включає `content` сам у себе.  
Вся логіка будується навколо двох канонічних кореневих ключів документа:

- **`$content`** / **`content`**: Конструктор класу `Content` (з `@nan0web/ui`) нормалізує вхід:
  ```javascript
  let content = [],
  	$content = {}
  if (typeof doc.$content === 'string') {
  	content = doc.$content
  }
  if (typeof doc.$content === 'object' && doc.$content !== null) {
  	if (Array.isArray(doc.$content)) {
  		$content = { $content: doc.$content }
  	} else {
  		$content = doc.$content
  	}
  }
  new Content({ ...$content, content })
  ```
- **`$access`** / **`access`**: Декларативні правила доступу, ролей та обробки обмежень.

### А. Маніфест вітрини релізів (`releases/_.nan0`)

Розташування: [packages/release/releases/\_.nan0](file:///Users/i/src/nan.web/packages/release/releases/_.nan0):
Глобальні ролі простору імен декларуються на рівні `_.nan0`:

```yaml
title: Релізи Платформи
$access:
  roles:
    - public
    - user
    - architect
    - admin
    - system
$content:
  - ReleaseStatusView: true
```

> **Важливе правило для `@nan0web/db` (Merge Hygiene):**  
> Коли дочірній документ (наприклад, `config.nan0`) перевизначає `$access: { role: admin }` без поля `roles`, операція каскадного злиття `merge` не повинна затирати глобально оголошені `$access.roles` значенням `undefined`. Це фіксується як стандарт у наступному релізі `@nan0web/db`.

---

### Б. Маніфест конфігурації релізів (`releases/config.nan0`)

Розташування: [packages/release/releases/config.nan0](file:///Users/i/src/nan.web/packages/release/releases/config.nan0):

```yaml
title: Конфігурація Релізів
$access:
  role: admin
  forbidden:
    redirect: /releases
$content:
  - Config:
      model: ReleaseConfig
      role: admin
```

---

## 2. Глобальний Модуль Авторизації (`$access` / Access Model з `@nan0web/auth`)

Сервіс авторизації постачається з пакета **`@nan0web/auth`**:

1. **Глобальний сервіс `$access`:**
   Перевіряє права контексту користувача (`context.user.role`) проти вимог документа `$access`:
   - Якщо рівень прав задовільний $\to$ продовжується рендер `$content`.
   - Якщо рівень прав недостатній $\to$ вступає в дію обробник `forbidden`.
2. **Поліморфізм `forbidden`:**
   - **Якщо рядок:** `forbidden: 'You have no access'` $\implies$ автоматично транслюється у `forbidden: { message: 'You have no access' }`.
   - **Якщо редирект:** `forbidden: { redirect: '/releases' }` $\implies$ виконує SPA/HTTP перенаправлення.
   - **Якщо вкладений документ ($ref):** `forbidden: { $ref: '/releases/unauthorized' }` $\implies$ OLMUI рендерить безпечний вкладений документ-замінник без мутації URL браузера.
3. **Декларація CLI-прав:**
   Декларується у системному контексті запуску додатка:
   ```javascript
   bootstrapApp(ReleaseApp, { access: { role: 'system' } })
   ```

---

## 3. Універсальна Мультіінтерфейсна Трансляція (OLMUI Matrix)

| Інтерфейс             | Вхідний потік (Runtime Payload)                     | Контекст середовища (Storage / Context)              | Результуюча дія OLMUI                 |
| :-------------------- | :-------------------------------------------------- | :--------------------------------------------------- | :------------------------------------ |
| **CLI (Термінал)**    | Аргументи та прапорці (`--releases-dir=...`, `-w`)  | `process.env`, `RELEASE_CWD`                         | ANSI / Table / Generator Intent       |
| **Web (Браузер)**     | HTTP Query (`?releasesDir=...`) / POST Body         | Cookies, `localStorage`, `@nan0web/db-browser`       | React / Lit / DOM Компоненти          |
| **Mobile / Desktop**  | Вхідні параметри запуску (Deep Link, Intent params) | Локальне сховище (App Cache, SQLite, `localStorage`) | Native / Capacitor / Electron Shell   |
| **API / Payload CMS** | REST JSON Body / GraphQL Arguments / MCP call       | Авторизаційний токен / JWT / Session Tenant          | JSON Document Response / Mutation     |
| **Voice / Robot**     | Аудіо/текстовий запит (**Prompt $\to$ Config Map**) | Робоче оточення, Сенсори, База навичок (RAG)         | Голосова відповідь / Дія маніпулятора |

---

## 4. Клікабельні Статуси у `releases/README.md` (`nan0release status -w`)

1. **Відносні посилання від `releases/` (Base: `releases/`):**
   - Посилання на каталог версії: `[**v3.7.0**](3/7/v3.7.0/)`
   - Посилання на контракти (спеки): `[`task.spec.js`](3/7/v3.7.0/task.spec.js)`
   - Посилання на запечатану регресію: `[`task.test.js`](../src/tests/releases/1/0/v1.0.3/task.test.js)`
   - Посилання на текстові документи: `[task.md](3/7/v3.7.0/task.md), [user.md](3/7/v3.7.0/user.md)`
2. **Результат ін'єкції у [packages/release/releases/README.md](file:///Users/i/src/nan.web/packages/release/releases/README.md):**
   ```markdown
   | Версія                    | Статус          | Контракт                                  | Регресія                                                        | Документи                                                    |
   | :------------------------ | :-------------- | :---------------------------------------- | :-------------------------------------------------------------- | :----------------------------------------------------------- |
   | [**v3.7.0**](3/7/v3.7.0/) | 🟡 Active (WIP) | [`task.spec.js`](3/7/v3.7.0/task.spec.js) | —                                                               | [task.md](3/7/v3.7.0/task.md), [user.md](3/7/v3.7.0/user.md) |
   | [**v3.6.0**](3/6/v3.6.0/) | 🟡 Active (WIP) | [`task.spec.js`](3/6/v3.6.0/task.spec.js) | —                                                               | [task.md](3/6/v3.6.0/task.md), [user.md](3/6/v3.6.0/user.md) |
   | [**v3.5.0**](3/5/v3.5.0/) | 🟡 Active (WIP) | [`task.spec.js`](3/5/v3.5.0/task.spec.js) | —                                                               | [task.md](3/5/v3.5.0/task.md), [user.md](3/5/v3.5.0/user.md) |
   | [**v1.0.3**](1/0/v1.0.3/) | 🟢 Closed       | —                                         | [`task.test.js`](../src/tests/releases/1/0/v1.0.3/task.test.js) | [task.md](1/0/v1.0.3/task.md)                                |
   | [**v1.0.2**](1/0/v1.0.2/) | 🟢 Closed       | —                                         | [`task.test.js`](../src/tests/releases/1/0/v1.0.2/task.test.js) | [task.md](1/0/v1.0.2/task.md)                                |
   | [**v1.0.0**](1/0/v1.0.0/) | 🟢 Closed       | —                                         | [`release.test.js`](1/0/v1.0.0/release.test.js)                 | [release.md](1/0/v1.0.0/release.md)                          |
   ```

---

## 5. Автоматичне очищення та гасіння `yield progress` при завершенні генератора (CLI / OLMUI)

### Опис та спостереження:
Під час виконання команд ModelAsApp (наприклад, `pnpm clean:brain` або інших, що роблять `yield progress(...)`), якщо генератор команди завершує роботу поверненням результату `return result(...)` без явного `yield progress(..., { stop: true })`, індикатор прогресу залишається висіти в терміналі останнім рядком (`[00:02] [<=> ] 0 Scanning ...%`).

### Архітектурне вирішення:
1. **Ядро ранера**: У [GeneratorRunner.js](file:///Users/i/src/nan.web/packages/ui-cli/src/ui/core/GeneratorRunner.js) при виході з генератора (`res.done`) викликати автоматичне очищення активних індикаторів (`adapter.clearActiveProgress()` або `hideActiveProgress()`).
2. **Команда**: У [CleanBrainCommand.js](file:///Users/i/src/nan.web/src/domain/app/CleanBrainCommand.js) перед виведенням підсумкових `yield show(...)` або завершенням ітератора передавати опцію зупинки прогресу.

---

## 6. Семантичний векторний індексатор знань (docs/**/*.md RAG Pipeline)

### Опис та мета:
Для уникнення "прогріву контексту" та паразитного сканування файлів через `grep`:
- Створити автоматичний індексатор на базі `@nan0web/knowledge` для всіх `docs/**/*.md`, `*.md` та `releases/**/task.md`.
- Індексатор нарізає документи на семантичні вузли (H2/H3 блоки) і будує векторні ембедінги (локально або через API).
- Інтеграція: інструмент `search_knowledge_base` дозволяє агентам знаходити точні правила за змістом (наприклад, "правила читання d.ts замість src") без галюцинацій та витрат токенів.

---

## 7. Структурні AST-маніпуляції (`replace_ast`) у `@nan0web/inspect`

### Опис та мета:
Замінити крихкі текстові правки (`replace_block`, `edit_file`) на структурні операції з AST для JS/TS та Markdown.

### Підтримувані мови та формати:
1. **JS / TS / JSX / TSX**:
   - На базі `ast-grep` (декларативні селектори) або `Babel AST / Recast` (зі збереженням коментарів та форматування).
   - Точкова модифікація: додати поле до `static UI`, змінити схему `static options`, додати метод до класу чи оновити `imports`.
2. **Markdown (`.md`)**:
   - На базі `@nan0web/markdown` (remark / mdast).
   - Структурне додавання рядків до таблиць, модифікація списків задач `[ ]` та розділів H2/H3 без ризику поламати відступи.


---

## 4. Експорт та Продуктизація Фрактальної Архітектури `AGENTS.md` (7iOS + NaN•Web)

- **Мета:** Перетворити фрактальну систему (`AGENTS.md` $L_0 \dots L_4$, PM-as-Code `releases/`, `nan0inspect api`, `nan0ai install`) на окремий експортний продукт / стартер (`nan0web init` / Open Core).
- **Ключові вимоги:**
  - Генератор шаблонної структури `AGENTS.md` з підтримкою `locale: uk | en`.
  - Автоматичне розгортання `releases/`, `.editorconfig`, `inspect.config.nan0` у новому проєкті.
  - Покращення UX помилки недоступності сервісу ембедінгів у `@nan0web/ai` (`Embedder.js`) з чіткою інструкцією підключення.

---

## 5. Markdown-as-Database + Поліморфна Модель Таблиці (`Table` / `TableView`)

- **Статус:** Backlog (низький пріоритет).
- **Детальний план:** [./backlog/markdown-as-db.md](./backlog/markdown-as-db.md).
- **Суть:** Декларативні директиви `<!-- table:csv0 ... -->` у Markdown, нейтральна модель `Table` (`@nan0web/types`) + стилістика `TableView` (`@nan0web/ui`), безпечні формули в `@nan0web/csv0`, поліморфна `MDTable` у `@nan0web/markdown` та інтеграція `build`/`sync` у `@nan0web/nan0web.app`.

---

## 6. Системний фікс `bin/release-guard.js` (орієнтація на `package.json` `version`)

- **Статус:** Backlog.
- **Проблема:** `findLatestReleaseDir()` у [`bin/release-guard.js`](../bin/release-guard.js) сліпо обирає найбільшу версію в `releases/X/Y/vX.Y.Z/`. Якщо в директорії вже лежить чорновий план наступного релізу (наприклад, `v3.5.0` зі статусом _«План (не в роботі)»_), pre-commit хук перевіряє staged-файли поточного патч-релізу (`v3.4.6`) за чужим `task.md`.
- **Рішення:** У `checkReleaseGuard()` спершу шукати папку релізу, що відповідає `package.json` `version` (наприклад, `releases/3/4/v3.4.6`), і використовувати `findLatestReleaseDir()` лише як fallback (або ігнорувати релізи зі статусом плану). Додати unit-тести на кейс «плановий `vX.(Y+1).0` поруч із поточним `vX.Y.Z`».
