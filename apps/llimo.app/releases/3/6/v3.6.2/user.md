---
version: "3.6.2"
locale: "uk"
---

# Журнал ітерацій `@nan0web/llimo.v3` v3.6.2

## Ітерація 1 — 2026-12-24
- Запит Архітектора: реалізувати реліз `v3.6.2` за паспортом `task.md`.
- Досліджено цільові файли:
  - `AiStrategyModel.js` (`StrategyListModel.run()`): `render('Table', ...)` не передає `interactive: false`, через що таблиця вмикає інтерактивний фільтр і не виводить поля `maxHallucinationRate`, `hallucinationMaxRetries`, `hallucinationAction`, `skipValidate`.
  - `AiStrategyModel.js` (`StrategyEditModel.run()`): `ask('select', ...)` передає `default: 'save'` замість `initial`, тому фокус скидається на 0 після кожної зміни; рядки моделей не вирівняні по ширині колонок і не мають заголовка над списком; відсутня дія `Save as...` та перемикання між іменованими стратегіями.
- Створено `user.md` та контрактні тести `task.spec.js` (TDD Red).

## Ітерація 2 — Реалізація та Верифікація (2026-12-24)
- Оновлено `AiStrategyModel.js`:
  - `StrategyListModel.run()`: передано `interactive: false` у `render('Table', ...)` та додано вивід `maxHallucinationRate`, `hallucinationMaxRetries`, `hallucinationAction`, `skipValidate`.
  - `StrategyEditModel.formatQueueMenuItems()`: вирівнювання колонок `#`, `MODEL`, `CONTEXT`, `IN/OUT`, `SPEED`, `LOCAL`, `PRIV` по ширині вмісту та друк заголовка над списком.
  - `StrategyEditModel.run()` та `editItem()`: збереження позиції курсора (`initial: lastFocus`) після зміни полів, додавання та переміщення/видалення елементів.
  - `AiStrategyModel.listStrategies()`, `saveToDb()`, `StrategyEditModel.selectActiveStrategy()`: додано дію `Save as...` (`.agent/strategy.<name>.nan0`) та вибір активної стратегії при наявності кількох файлів у `.agent/`.
- Оновлено `package.json` (`3.6.1` → `3.6.2`) та `task.md`.

## Ітерація 3 — Зауваження Архітектора (2026-12-24 19:34)
1. **Хоткеї у селектбоксах:** зафіксувати ідею сірих підказок хоткеїв (`> 1`, `> d | CTRL + d`, `> q | ESCAPE`) у беклозі `packages/ui-cli/releases/backlog.md`.
2. **Довге завантаження на старті `strategy edit`:** показувати `yield progress(...)` під час `ai.refreshModels()`.
3. **Іконка `Save as...`:** замінити `💾 Save as...` на `↓ Save as...`.
4. **Зробити іншу стратегію за замовчуванням:** додати дію `★ Set as default` при редагуванні іменованої стратегії (зберігає попередню `.agent/strategy` у `.agent/strategy.backup.nan0` і записує поточну в `.agent/strategy`).
5. **Дублікати заголовка та скидання фокусу в `StrategyEditModel.run()`:**
   - передавати числовий індекс у `initial` (оскільки `SelectModel.initial` очікує `number`),
   - друкувати заголовок колонок один раз перед циклом, а не на кожній ітерації.

## Ітерація 4 — Зауваження Архітектора (2026-12-24 19:51)
1. **Кеш моделей (TTL кілька годин) + `--refresh-models`:** зафіксовано в беклозі `apps/llimo.v3/releases/backlog.md`.
2. **Shell-автокомпліт для всіх рівнів навігації (`llimo3 str<Tab> e<Tab>`):** зафіксовано в беклозі `packages/ui-cli/releases/backlog.md`.
3. **Прогрес-бар:** прибрано `yield progress(...)` у `StrategyEditModel.run()`, щоб рядок `[00:01] [ <=> ] 0 ✔ Loading available models...` не залишався над меню.
4. **Курсор активної стратегії (`.agent/strategy.current.nan0`):** замість `strategy.backup.nan0` при `★ Set as default` записується курсор `.agent/strategy.current.nan0` (`{ active: '<name>' }`), який читається в `loadWithSource(db)` та позначається `★` у `listStrategies(db)`.

## Ітерація 5 — Зауваження Архітектора (2026-12-24 20:00)
1. **Курсор у `selectActiveStrategy`:** передано `baseLoad.relPath` у `selectActiveStrategy`, додано маркер `★` біля активної стратегії та числовий `initial` на її позицію.
2. **Прогрес-бар:** повернуто `yield progress(t(StrategyEditModel.UI.loadingModels))` перед `ai.refreshModels()`.

## Ітерація 6 — Побажання на наступний реліз (2026-12-24 20:12)
- Курсор `★ PrivateCheap` підтверджено в терміналі.
- Зафіксовано в `apps/llimo.v3/releases/backlog.md`:
  1. Кешування моделей (не завантажувати з мережі без `--refresh-models`).
  2. Зведені пороги при виборі стратегії (мін. приватність, мін. швидкість, мін. контекст у `KT` / `MT`).

## Ітерація 7 — Зауваження на наступні релізи (2026-12-24 20:20)
- Зафіксовано в `packages/ui-cli/releases/backlog.md`: transient/clear режим для `ProgressBar`, щоб зникав після завершення.
- Зафіксовано в `apps/llimo.v3/releases/backlog.md`: розрахунок вартості електроенергії для локальних моделей замість `free` та виявлення локальних моделей (`lms ls`, `google/gemma-4-12b`, 6 ток/с).
