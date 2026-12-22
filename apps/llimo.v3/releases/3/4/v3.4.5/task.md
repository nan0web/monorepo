---
version: "3.4.5"
status: "wip"
locale: "uk"
---

# Реліз `@nan0web/llimo.v3` v3.4.5 (patch)

## Мета
Виправити контракт `@validate` та прикладів виклику команд у системному промпті (щоб моделі не злітали на простих read-only командах на кшталт `@ls`), перевести `PromptBuilder` на ліниве завантаження воркфлоу (`@workflow <name.md>` / `--pipeline`), а також додати в `llimo3 models` локальну статистику (`LOCAL` із `~/.llimo/stats.jsonl` без аліасів) і оцінку приватності (`PRIV`, `0–10`).

## Definition of Done
- [ ] `data/uk/system.md` та `data/en/system.md`: додано приклад виклику команди (`---boundary:@ls---`) і жорстке правило `@validate` (лише точні заголовки блоків, без аргументів команд і шляхів усередині команди).
- [ ] `ValidateCommand.normalizeTargetName()`: для рядків, що починаються з `@`, залишає лише перший токен команди (`@ls bin` → `@ls`).
- [ ] `PromptBuilder`: звичайні запити отримують лише ядро протоколу + компактний індекс воркфлоу; повний текст воркфлоу підтягується ліниво через `@workflow <name.md>` або `--pipeline`.
- [ ] `ModelsModel` / `llimo3 models`: колонка `LOCAL` (агрегація `~/.llimo/stats.jsonl` без аліасів ключів) та `PRIV` (`0–10`, локальна `10`, Hetzner `9`).
- [ ] Усі тести (`release:spec`, `test:all`, `inspect`) зелені.

## Target Files
- `[NEW]` `releases/3/4/v3.4.5/{task.md,task.spec.js,user.md}`
- `[MODIFY]` `data/uk/system.md`
- `[MODIFY]` `data/en/system.md`
- `[MODIFY]` `src/domain/app/commands/ValidateCommand.js`
- `[MODIFY]` `src/domain/app/chat/PromptBuilder.js`
- `[MODIFY]` `src/domain/app/chat/PromptBuilder.test.js`
- `[MODIFY]` `src/domain/app/LlimoApp.js`
