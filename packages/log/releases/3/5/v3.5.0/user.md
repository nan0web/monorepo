---
version: "3.5.0"
locale: "uk"
---

# Що нового у `@nan0web/log` v3.5.0

- Додано поліморфну підтримку `stdout` та `stderr` у `LogConsole` і `Logger`.
- Маршрутизація потоків: `info` та `write` → `stdout`; `debug`, `log`, `warn`, `error` та `writeErr` → `stderr`.
- Усі термінальні властивості (`isTTY`, `columns`, `rows`, `write`, `writeErr`) працюють через інжектовані потоки, що спрощує тестування та усуває прямі звернення до `process.stdout`/`process.stderr` у споживачах (`@nan0web/ui-cli`).

## Нотатки виконання
- Зафіксовано архітектурні зауваження у `releases/backlog.md` (інжектовані потоки виконано у v3.5.0; окремий легкий експорт `@nan0web/log/browser` без `Logger` та `string-width` залишено у беклозі).
- Пройдено цикл TDD Red → Green: `releases/3/5/v3.5.0/task.spec.js` (6 fail / 1 pass → 7 pass / 0 fail).
- `knip.json` оновлено (`"releases/**"` у `ignore`).
