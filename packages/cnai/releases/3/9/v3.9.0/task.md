---
version: "3.9.0"
package: "@nan0web/cnai"
locale: "uk"
status: "done"
---

# Реліз v3.9.0: Команда `cnai models` та коректне ім'я CLI

## Мета
Додати команду `models` у `packages/cnai` (`AiAppModel`) для перегляду, фільтрації та експорту моделей і їхніх вартостей, а також виправити захардкоджене ім'я `nan0ai` у повідомленнях CLI.

## Контекст проблеми
1. При виклику `cnai models` CLI видає: `Unknown command: "models". Run "nan0ai --help" for available commands.`
2. У `packages/cnai/bin/nan0ai.js` жорстко передається `appName: 'nan0ai'`, навіть якщо утиліта викликана через бінарник `cnai`.
3. У `packages/cnai/src/domain/AiAppModel.js` рядок `"nan0ai --help"` захардкоджений у тексті помилки невідомої команди, а сама команда `models` відсутня у `AiAppModel.command.options`, хоча `ModelProvider`, `ModelInfo` та `Pricing` уже реалізовані саме в `@nan0web/cnai`.

## Target Files
- `[MODIFY] packages/cnai/bin/nan0ai.js`
- `[MODIFY] packages/cnai/src/domain/AiAppModel.js`
- `[NEW] packages/cnai/src/domain/ModelsModel.js`
- `[NEW] packages/cnai/src/domain/ModelsModel.test.js` (або `task.spec.js` у цьому релізі)

## Definition of Done
- [x] **Динамічний `appName`:** `bin/nan0ai.js` визначає `appName` за викликаним бінарником (`cnai` або `nan0ai`), а `AiAppModel` використовує `this._.appName` замість захардкодженого `nan0ai` у повідомленнях `--help` та помилках.
- [x] **Команда `models` (`ModelsModel`):** Реалізовано `ModelsModel` (`static alias = 'models'`) як `ModelAsApp` у `packages/cnai/src/domain/ModelsModel.js` та підключено до `AiAppModel.command.options`.
- [x] **Фільтрація моделей:** Підтримка `--filter` (glob-паттерни типу `"hetzner/*"`, `"openai/gpt-*"` та операторні фільтри `provider=`, `id~`, `price<`, `context>`).
- [x] **Формати виводу та чистий pipe:** Підтримка `--format` (`table`, `compact`, `tsv`, `json`), `--no-header` та `--no-cache`; при `!process.stdout.isTTY` у `stdout` виводяться лише дані моделей та їхніх вартостей без службового шуму.
- [x] **Верифікація:** Пройдено `pnpm --filter @nan0web/cnai run test:all` та `pnpm --filter @nan0web/cnai run inspect`.

## Приклади використання після реалізації
```bash
cnai models --filter "hetzner/*" --format compact > models.txt
cnai models --filter "openai/gpt-*" --format compact --no-header >> models.txt
```
