---
version: "3.5.1"
status: "done"
locale: "uk"
---

# Реліз `@nan0web/types` v3.5.1

## Мета
Виправити round-trip інваріант `NaN0.stringify` → `NaN0.parse` для об'єктів у масиві, коли перше поле об'єкта є складною структурою (вкладений об'єкт, масив або багаторядковий рядок) і після нього йдуть інші поля (`rest.length > 0`).

## Definition of Done
- [x] `NaN0.addArrayItemToNode()` серіалізує об'єкт із `isSubComplex && rest.length > 0` через маркер `-` і дочірні поля на рівні `level + 1`.
- [x] `NaN0.parse(NaN0.stringify(data))` повертає структурно ідентичний об'єкт для масивів об'єктів та кортежів.
- [x] Усі існуючі тести `packages/types` проходять без регресій.

## Target Files
- `[MODIFY]` `src/domain/NaN0.js`
- `[MODIFY]` `src/domain/NaN0.test.js`
- `[NEW]` `releases/3/5/v3.5.1/task.md`
- `[NEW]` `releases/3/5/v3.5.1/task.spec.js`
- `[NEW]` `releases/3/5/v3.5.1/user.md`
