---
title: "Короткі посилання (#content/#vars) та спрощення AGENTS.md"
status: draft
locale: uk
---

# Короткі посилання та спрощення `AGENTS.md`

> Розділ про оновлення `docs/uk/workflows/cocodev-orchestrator.md` уже виконано (прибрано LLM-аудитора коду та LLM-верифікатора DoD, зафіксовано `Hydrogen Low` для тест-раннера і `pnpm inspect`).

## Залишилось

### 1. Короткі посилання для агентів (`#content#...`, `#vars#{...}`)
- `docs/uk/file.md#content#Terms` — витягти лише секцію `Terms` із тіла Markdown.
- `docs/uk/file.md#content#H1` — витягти лише заголовок `H1`.
- `docs/uk/file.md#vars#{layer,locale,intent}` — витягти лише вказані поля з YAML frontmatter (`vars`).
- Варіант уніфікації: брати `H1` як `intent`, якщо `vars.intent` не задано.
- Де реалізувати: `@nan0web/markdown` (див. `packages/markdown/releases/backlog/md-selector.md`) або утиліта в `@nan0web/cnai` (`cnai get` / `GetSourceIntent`) з інтеграцією у `Projection.fromContent(...)`.

### 2. Спрощення `AGENTS.md` (Zero-Duplication)
- Замість повторення повних текстів інваріантів у `nan.web/AGENTS.md` та дочірніх `AGENTS.md`, посилатися на єдиний **Індекс Інваріантів Платформи** через короткі селектори (`#content#...`, `#vars#{...}`).
- Забезпечити автоматичне збирання/групування інструкції з фрагментів без ручного копіювання тексту між файлами.
