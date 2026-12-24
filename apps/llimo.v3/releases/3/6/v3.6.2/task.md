---
version: "3.6.2"
status: "draft"
locale: "uk"
---

# Release v3.6.2 — `strategy` Read-Only Output, Focus Preservation, Table Alignment & Named Strategies (`Save as...`)

## Контекст
Зауваження Архітектора за результатами тестування `v3.6.1`:
1. `llimo3 strategy` рендерить інтерактивну таблицю (`Enter text to filter or type exit to quit`), де інтерактивність заважає і приховує решту параметрів стратегії.
2. У `llimo3 strategy edit` після зміни будь-якого поля (напр. `skipValidate` через пробіл/Enter) фокус скидається на 1-й елемент списку.
3. У `llimo3 strategy edit` рядки моделей не вирівняні по ширині колонок і не мають заголовка над списком.
4. Немає можливості зберігати іменовані стратегії (`Save as...`) та перемикатися між ними, якщо їх більше ніж одна.

## План реалізації (TDD)
- [ ] **1. `llimo3 strategy` (read-only вивід):** у `StrategyListModel.run()` виводити статичну вирівняну таблицю без інтерактивного фільтра та показувати всі параметри стратегії.
- [ ] **2. Збереження фокусу в `StrategyEditModel.run()`:** передавати `initial` (останню вибрану позицію/індекс) у `ask('select', ...)` після зміни поля або переміщення елемента.
- [ ] **3. Вирівнювання колонок і заголовок у `StrategyEditModel.run()`:** рахувати ширину колонок по всіх моделях у черзі, вирівнювати рядки та друкувати заголовок над списком.
- [ ] **4. Іменовані стратегії (`Save as...` + вибір):** додати дію `Save as...` (збереження у `.agent/strategy.<name>.nan0`) та вибір активної стратегії при наявності кількох файлів.

## Target Files
- `[NEW]` `releases/3/6/v3.6.2/{task.md,user.md,task.spec.js}`
- `[MODIFY]` `src/domain/strategy/AiStrategyModel.js`
- `[MODIFY]` `package.json`
