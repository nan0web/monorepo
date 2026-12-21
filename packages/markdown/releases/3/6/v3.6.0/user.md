# User Feedback & Metrics v3.6.0

## Метрики Виконання
- Витрачений час: 0.4 год
- Кількість ітерацій: 3
- RRS: ready for seal
- Покриття контрактами: 100% (8/8 `task.spec.js`, 4/4 `MDSelector.test.js`)

## Лог Ітерацій
- 2026-12-21: Закрито `v3.5.0` (підтверджено публікацію на NPM). Ініційовано `v3.6.0` для задачі `md-selector.md`, збережено локальний фікс `NaN0.stringify` у `Markdown.js`.
- 2026-12-21: Пройдено TDD Red → Green: реалізовано `MDSelector.js`, `Markdown.prototype.select`, експорт з `src/index.js` та `MDSelector.test.js`. Верифіковано `test:release` (12/12), `test` (159/159), `build` (`tsc` clean).
- 2026-12-21: Видалено дублюючий `release.md` (залишено канонічний `task.md`). Пройдено паралельний гейт CoCoDev Orchestrator:
  - Test & Validation Runner: `test:release` (12/12), `test:all` (`test` 159/159, `test:docs` 17/17, `build`, `knip` clean, exit 0).
  - Architecture & Anti-Pattern Auditor: `PASS`.
  - DoD & Spec Verifier: `PASS`.
- 2026-12-21 (Правка Архітектора):
  - Прибрати хардкод `field === 'intent'` у `MDSelector.js` (замінити на розширюваний `options.fallbacks`).
  - Додати повноцінні описи у JSDoc для всіх методів `MDSelector.js` (UX документації).
  - Перевірити `elementToHTML` у `Markdown.js` (хардкод тегів + розмір файлу > 300 рядків).
- 2026-12-21: Додано тест із доменним підкласом `AgentDoc extends Markdown` у `task.spec.js`, який проєктує `intent` із `H1` після парсингу.
