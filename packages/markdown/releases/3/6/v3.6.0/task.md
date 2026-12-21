---
version: 3.6.0
type: minor
status: active
locale: uk
models:
  - MDSelector
  - Markdown
---

# 🚀 Release v3.6.0: MDSelector (@nan0web/markdown)

## 🏁 Overview (Огляд)

Реалізація детермінованого селектора `MDSelector` для `@nan0web/markdown` (перенесено з `releases/backlog/md-selector.md`):
1. **Always Array Contract:** `md.select(selector)` та `MDSelector.select(md, selector)` завжди повертають масив.
2. **Zero-Regex:** парсинг документа через `Markdown`, розбір рядка-селектора через детерміновані рядкові операції (без regex).
3. **Матриця селекторів:**
   - порожній селектор / `#content` → `[...md.document.children]`
   - `#vars`, `#vars#field`, `#vars#{a,b}` (із фолбеком `intent` на перший `H1`)
   - `#content#H1`..`#content#H6`, `#content#Title`, `[index]`, `+N`, екранований `\+`
   - `#content#Parent/Child`, `#content#L10-L25`
   - композит через `&`
4. **Межа секції:** до наступного заголовка рівня $\le L$, `MDHorizontalRule` (`---`) або кінця документа. `MDCodeBlock` ігнорується при пошуку заголовків. При `+N` (`N > 0`) беруться перші `N` не-`MDSpace` дочірніх елементів секції.
5. **Супутній багфікс:** у `Markdown.js` вже присутній локальний фікс серіалізації вкладених об'єктів у `nan0`-frontmatter через `NaN0.stringify(metadata).trimEnd()`.

## 🎯 Target Files

- `[NEW]` `packages/markdown/src/MDSelector.js`
- `[NEW]` `packages/markdown/src/MDSelector.test.js`
- `[MODIFY]` `packages/markdown/src/Markdown.js` (метод `select(selector)`, збереження фіксу `NaN0.stringify`)
- `[MODIFY]` `packages/markdown/src/index.js` (експорт `MDSelector`)
- `[NEW]` `packages/markdown/releases/3/6/v3.6.0/task.md`
- `[NEW]` `packages/markdown/releases/3/6/v3.6.0/user.md`
- `[NEW]` `packages/markdown/releases/3/6/v3.6.0/task.spec.js`

## 📋 Завдання (Tasks)

- [x] [task-1] Закрити попередній опублікований реліз `v3.5.0` (`status: done`).
- [x] [task-2] Створити контракти `v3.6.0/task.spec.js` (TDD Red).
- [x] [task-3] Реалізувати `MDSelector`, `Markdown.prototype.select` та експорт з `src/index.js`.
- [x] [task-4] Додати юніт-тести `src/MDSelector.test.js` та пройти `test`, `test:release`, `build`.
