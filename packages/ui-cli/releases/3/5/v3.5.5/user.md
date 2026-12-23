---
version: "3.5.5"
locale: "uk"
---

# Що нового у `@nan0web/ui-cli` v3.5.5

- Додано підтримку `--no-<flag>` (наприклад, `--no-mcp`, `--no-rules`) як короткої форми `--<flag>=false` при парсингу CLI-аргументів у `modelFromArgv`.
- У `IntentDispatcher` вивід та очищення прогрес-індикаторів переведено на `process.stderr` (щоб не засмічувати `stdout` пайплайнів) і додано підтримку `stop: 'hide'`.
