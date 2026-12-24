---
version: "3.5.7"
locale: "uk"
---

# Що нового у `@nan0web/ui-cli` v3.5.7

- Додано transient/clear режим (`clear: true` або `transient: true`) для `ProgressBar`, `Spinner`, `ProgressBarModel` та `IntentDispatcher`.
- При завершенні прогрес-бару або спінера з `clear: true` / `transient: true` рядок індикатора повністю очищається, не залишаючи `✔ ...` над інтерактивним меню.

## Зауваження та рішення
- Старт релізу v3.5.7 згідно з вибором Архітектора із `releases/backlog.md` (задача №3: ProgressBar Transient/Clear Mode).
- Реалізовано `clear` / `transient` у `ProgressBar`, `Spinner`, `ProgressBarModel` та `IntentDispatcher` (`#stopIndicator`, `clearActiveProgress`, `progressIntent` у non-TTY).
- Перевірено `test:release` (11/11 pass) та `test:all` (`test`: 214/214 pass, `test:docs`: 23/23 pass, `build`: OK, `knip`: OK).
- **Фідбек Архітектора (2026-12-24):** Для indeterminate режиму `ProgressBar` (`total === undefined`) замінити рухомий `[ <=> ]` на один символ Брайля (`⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏`).
