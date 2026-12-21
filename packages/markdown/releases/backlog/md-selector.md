---
title: "MDSelector — матриця селекторів #content/#vars, стандарти та проєкція Markdown -> Model"
status: in_progress
locale: uk
priority: medium
release: "v3.6.0"
---

# Задача: Реалізувати `MDSelector` у `@nan0web/markdown`

## Оцінка пріоритету: чи критично це зараз?
**Середній (не блокує поточну роботу, але фундамент для Zero-Duplication `AGENTS.md`).**
- Для **поточного** каскаду `AGENTS.md` достатньо вже існуючого `new Markdown(raw)` (`md.vars` + `md.document`), щоб детерміновано збирати `system`-повідомлення без LLM-агента та без regex.
- **`MDSelector`** стає справді необхідним у момент, коли ми хочемо **точково** підтягувати окремі секції (`#content#Terms`, `#vars#{layer,intent}`) замість повного файлу, щоб:
  - прибрати дублювання правил між батьківським і дочірнім `AGENTS.md`;
  - економити токени в `system`-повідомленні та `cnai get`.

## Порівняння з міжнародними конвенціями

| Стандарт / Інструмент | Синтаксис | Що збігається з нашим планом | Відмінність / Нюанс |
| :--- | :--- | :--- | :--- |
| **RFC 3986** (URI Fragment) | `file.md#fragment` | Один фрагмент `#` після шляху | Множинні `#` всередині фрагмента (`#vars#...&#content#...`) — це **власний DSL**, а не стандартний HTML-якір |
| **W3C Media Fragments** | `#t=10,20&xywh=...` | Використання **`&`** як роздільника композиції частин фрагмента | У W3C це пари `key=value`; у нас це композиція селекторів (`#vars#{...}&#content#...`) |
| **W3C Text Fragments** | `#:~:text=start,end` | Ідея адресації піддіапазону документа без редагування самого документа | Складний для людини й не прив'язаний до AST Markdown |
| **Obsidian / WikiLinks** | `[[file#Heading#Sub]]` | Ієрархічне звернення до заголовків | У нас для вкладеності використано `/` (`Parent/Child`), щоб `#` відділяв простір імен (`#vars` / `#content`) |
| **RFC 6901** (JSON Pointer) | `/vars/layer`, `/0/title` | Чітка деревоподібна адресація, нульова індексація `[0]` | Не має семантики Markdown-секцій (`+N` дітей, межа `---`) |
| **XPath / CSS** | `h2:nth-of-type(2)` | `[0]`, `[1]` для вибору конкретного збігу | Значно коротший запис |

**Висновок:** запропонований синтаксис — це **прагматичний власний DSL** для AI-агентів (найближчий до суміші W3C Media Fragments `&` + JSON Pointer `[0]` + Obsidian). Якщо пріоритет — максимальна стандартність URI для зовнішніх інструментів, альтернативою є query-подібний формат: `?vars=layer,intent&content=Terms[1]+1` або RFC 6901 JSON Pointer `/vars/layer`.

## Інваріанти (Zero-Breakage)
1. **Zero-Regex:** парсинг frontmatter та заголовків виконується **виключно** через `Markdown` (`@nan0web/markdown`) або `@nan0web/csv0`.
2. **Always Array Contract:** `md.select(selector)` / `MDSelector.select(md, selector)` **завжди повертає масив** (0, 1 або N елементів).
3. **Межа секції (Heading Scope):** секція заголовка рівня $L$ включає сам заголовок і всі наступні елементи **до** наступного заголовка рівня $\le L$, горизонтальної лінії `---` (`MDHorizontalRule`) або кінця документа. `MDCodeBlock` ігнорується при пошуку заголовків.
4. **Оператор `+N`:**
   - `#content#H1+0`, `#content#Terms+0` — лише сам заголовок без дітей.
   - `#content#Terms+2` — заголовок і перші 2 дочірні елементи.
   - `#content#Terms[1]+1` — другий збіг `Terms` і 1 перша дитина.
   - Без `+N` — заголовок і **всі** діти в межах секції.
   - Літеральний `+` у назві заголовка екранується як `\+` (`#content#Terms\+0`).
5. **Композит через `&`:** `#vars#{layer,intent}&#content#Terms`.
6. **Pure Domain:** без `node:fs` / `node:path`.

## Розширюваність: Markdown → Model Projection
Ключова архітектурна ідея від Архітектора:
- Кожен Markdown-документ може бути **проєкцією на модель (`Model-as-Schema`)**:
  - `H1` може мапитися на поле `title` або `intent` (якщо `vars.intent` не задано).
  - Секції/блоки (`## Rules`, `## Terms`) — на типізовані поля об'єкта моделі.
  - Таблиці (`MDTable`) та списки (`MDList`) — на масиви записів у моделі.
- На першому етапі `AgentMD` (`@nan0web/cnai/AGENTS.md.js`) має стати першою такою `ModelAsApp`-проєкцією, що використовує `@nan0web/markdown` (і пізніше `MDSelector`) для детермінованої збірки `system`-повідомлення без LLM-агента.

## Повна матриця селекторів

| Селектор | Призначення | Результат (завжди масив) |
| :--- | :--- | :--- |
| *(порожньо)* | Весь документ | `[...md.document.children]` |
| `#vars` | Увесь frontmatter | `[md.vars]` |
| `#vars#layer` | Одне поле frontmatter | `[{ layer }]` (для `intent` фолбек на перший `H1`) |
| `#vars#{layer,locale,intent}` | Підмножина полів frontmatter | `[{ layer, locale, intent }]` |
| `#content` | Усе тіло без frontmatter | `[...md.document.children]` |
| `#content#H1` … `#content#H6` | Усі заголовки рівня $N$ + всі діти | `MDElement[]` |
| `#content#H1+0`, `#content#H6+0` | Лише заголовки рівня $N$ без дітей | `MDElement[]` |
| `#content#H2[1]` | 2-й заголовок `H2` (0-based) + всі діти | `MDElement[]` |
| `#content#Terms` | Усі заголовки `Terms` (case-insensitive) + всі діти | `MDElement[]` |
| `#content#Terms+0` / `+2` | Лише заголовок / заголовок + 2 дитини | `MDElement[]` |
| `#content#Terms[0]` / `[1]+1` | Конкретний збіг / збіг + 1 дитина | `MDElement[]` |
| `#content#Parent/Child` | Підсекція `Child` всередині `Parent` | `MDElement[]` |
| `#content#L10-L25` | Діапазон рядків (1-based inclusive) | `[new MDElement({ content })]` |
| `#vars#{layer,intent}&#content#Terms` | Композит через `&` | Об'єднаний масив результатів |

## Файли для реалізації (коли буде взято в роботу)
- `[NEW]` `packages/markdown/src/MDSelector.js`
- `[NEW]` `packages/markdown/src/MDSelector.test.js`
- `[MODIFY]` `packages/markdown/src/Markdown.js` (метод `select(selector)`)
- `[MODIFY]` `packages/markdown/src/index.js` (експорт `MDSelector`)
