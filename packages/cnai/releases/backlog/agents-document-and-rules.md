---
title: "AgentsDocument та AgentsRule — фрактальний каскад правил AGENTS.md з #тегами, трасуванням та MCP/CLI"
status: backlog
locale: uk
priority: high
---

# Задача: `AgentsDocument` та `AgentsRule` (`@nan0web/cnai/AGENTS.md.js`)

## Мета
Перетворити каскад `AGENTS.md` (`L0 → L1 → L2 → ...`) на детерміновану, тестовану в пам'яті модель правил (`AgentsRule` + `AgentsDocument`), яка:
1. Формує скомпоновані `system` та `user` повідомлення без LLM-агента.
2. Замінює або доповнює правила за `#тегами` у заголовках `##`.
3. Виявляє дублікати, перевизначення та немарковані (`unknown`) заголовки.
4. Доступна через **CLI** (`cnai` / `@nan0web/cnai/AGENTS.md.js`) та **MCP** для всіх агентів.

---

## Архітектура та Формат `AGENTS.md`

### 1. Теги в заголовках `##` (`H2`)
Кожен `##` у `AGENTS.md` — це окреме правило (`AgentsRule`):
- `## Testing #testing` та в нижчому рівні `## QA #testing` — мають спільний ключ `testing`; нижчий рівень **перезатирає** попередній блок `testing`.
- `#testing+` — **доповнює** попереднє правило з ключем `testing` замість перезапису (`mode: 'append'`).
- `#system` / `#user` — визначає, куди потрапляє правило: у `system`-промпт (за замовчуванням) чи у друге `user`-повідомлення.
- Заголовки `##` **без тегів** позначаються тегом `unknown` (зберігається список точних назв цих заголовків для аудиту).
- Дозволяється кілька тегів у заголовку (наприклад, `## Testing #testing #user`).

### 2. Zero-Regex Парсинг
- Розширити/використати `Markdown` (`@nan0web/markdown`) для парсингу frontmatter та елементів дерева (`MDHeading2`, вміст секцій) — **без regex** для frontmatter.
- `intent` у frontmatter має фолбек на перший `H1` (`MDHeading1`).

---

## Контракт моделей

### `AgentsRule` (`Model`)
- `key` (`string`) — основний ідентифікатор правила (перший функціональний `#tag`, або `'unknown'`).
- `title` (`string`) — чиста назва заголовка без `#тегів`.
- `tags` (`string[]`) — усі теги заголовка.
- `role` (`'system' | 'user'`) — цільове повідомлення (дефолт `'system'`).
- `mode` (`'replace' | 'append'`) — стратегія злиття (`replace` для `#tag`, `append` для `#tag+`).
- `content` (`string`) — тіло правила.
- `source` (`string`) — шлях до файлу `AGENTS.md`.
- `layer` (`string`) — рівень (`L0`, `L1`, `L2`, ...).

### `AgentsDocument` (`ModelAsApp`)
При запуску `doc.run()` (на In-Memory `@nan0web/db` або `DBFS`):
1. Стрімить через `log(...)` кожен підвантажений файл у каскаді (від кореня `L0` до цільової директорії).
2. Зливає правила та рахує точну **трасу фрактальності (`trace`)**:
   - `loaded`: `Array<{ path, layer, rulesCount }>` — які файли/агенти підвантажились для директорії;
   - `added`: `string[]` — нові ключі правил;
   - `duplicates`: `Array<{ key, sources }>` — скільки й де виявлено дублікатів;
   - `overridden`: `Array<{ key, from, to }>` — які правила перезаписано на глибших рівнях;
   - `appended`: `Array<{ key, from, to }>` — які правила доповнено через `#tag+`;
   - `unknown`: `Array<{ title, source }>` — точні заголовки без тегів та їх кількість.
3. Повертає фінальний `result(...)`: `{ system, user, rules, trace }`.

---

## Легке тестування та інтеграція (CLI + MCP)
1. **Тести в пам'яті (`In-Memory @nan0web/db`):**
   - Легко перевіряти будь-яку директорію (`AGENTS.md` → `src/AGENTS.md` → `src/test/AGENTS.md`) і бачити:
     - які агенти підвантажилися;
     - які фінальні «формули»/правила на виході;
     - скільки `duplicates`, `overridden`, `appended`, `unknown`.
   - Обов'язковий крок після перенаписання правил агента — прогін тесту композиції.
2. **CLI та MCP:**
   - Додати команду/експорт у `cnai` CLI (`cnai agents <path>` / `npx @nan0web/cnai/AGENTS.md.js <path>`) та відповідний **MCP tool** (`compose_agents_md` або аналог у MCP-сервері `@nan0web/cnai`), доступний для всіх агентів.

---

## Поточний стан (що вже підготовлено)
- Прототип [AGENTS.md.js](file:///Users/i/src/nan.web/packages/cnai/src/domain/AGENTS.md.js) + [AGENTS.md.test.js](file:///Users/i/src/nan.web/packages/cnai/src/domain/AGENTS.md.test.js) (`2 pass, 0 fail`).
- Оновлено [cocodev-orchestrator.md](file:///Users/i/src/nan.web/docs/uk/workflows/cocodev-orchestrator.md) (детермінований Оркестратор).
- Пов'язані беклоги:
  - `@nan0web/test`: `packages/test/releases/backlog/fix-global-nan0test-cli.md`
  - `@nan0web/markdown`: `packages/markdown/releases/backlog/md-selector.md`
  - `@nan0web/cnai` (категоризація `domain/`): `packages/cnai/releases/backlog/domain-categorization.md`
