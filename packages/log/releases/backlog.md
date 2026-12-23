---
locale: "uk"
package: "@nan0web/log"
---

# Беклог `@nan0web/log`

## Архітектурні покращення

- [ ] **Окремий легкий експорт для браузера (`@nan0web/log/browser` або `LogConsole` без `Logger` та `string-width`)**
  - Контекст: `LogConsole` обгортає лише `console`, але основна точка входу також імпортує `Logger` (разом із форматуванням та `string-width`).
  - Рішення: якщо розмір веб-бандлу стане критичним, додати окремий легкий експорт у `package.json` (`exports`), який віддає лише `LogConsole` / `NoConsole` без `Logger`-форматування та залежності `string-width`.

- [x] **Інжектовані потоки `stdout` / `stderr` замість прямих звернень до `process.stdout` у `Logger.js`** *(заплановано та виконується у [v3.5.0](./3/5/v3.5.0/task.md))*
  - Контекст: `Logger.js` напряму читав `process.stdout` у `write()` / `isTTY` / `columns` / `rows` / `clear()` / `clearLine()` / `getWindowSize()`.
  - Рішення: інжектувати `stdout` і `stderr` у `LogConsole` та `Logger` із безпечним фолбеком на `process.stdout` / `process.stderr` у Node.js та на `globalThis.console` у браузері.
