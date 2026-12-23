---
package: "@nan0web/inspect"
locale: "uk"
status: "backlog"
---

# Беклог: Міграція релізних спек у регресію та само-аудит `@nan0web/inspect`

## 1. Виправлення та перенесення релізних спек (`release:spec` → `src/test/releases/`)
- Розібрати 7 падінь у старих спеках `releases/1/0/v1.0.0/task.spec.js`, `releases/3/9/v3.9.0/task.spec.js`, `releases/3/9/v3.9.1/task.spec.js`.
- Перенести актуальні релізні тести (`*.spec.js`) у регресійну сюїту `src/test/releases/<major>/<minor>/vX.Y.Z/task.test.js`, щоб вони виконувалися у `test:release` та `test:all`.

## 2. Усунення зауважень `nan0inspect` на самому пакеті `@nan0web/inspect`
- Додати `knip.json` та налаштувати чистий `knip`.
- Додати обов'язкову директорію `play/` (playground).
- Підключити `@nan0web/i18n` та створити словник `data/_/t.nan0` (для `ModelAsApp` / `static UI`).
- Перенести платформені імпорти з `src/domain/app/CircularDependencyAuditor.js` (рядки 3, 114) у `src/ports/` та інжектувати через `options`.
- Прибрати `hardcoded_field_init` у `src/domain/config/InspectConfig.js` (`this.theming`) та `src/domain/AuditorModel.js` (`this.fix`).
- Замінити `DBFS` на In-Memory `@nan0web/db` у `src/domain/app/BuildWorkflowsApp.test.js:46` (`dbfs_in_test`).
