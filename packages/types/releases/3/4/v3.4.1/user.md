# User Feedback & Decisions Log (`v3.4.1`)

## 2026-11-27

- **Запит користувача:** `@nan0web/types` усе ще на `3.4.0` без опублікованого `Format`; залежний пакет/додаток отримує помилку при зверненні до `@nan0web/types`.
- **Діагноз:**
  1. У npm опублікована версія `3.4.0` (17.09.2026), де `Format` відсутній.
  2. У локальному `types/index.d.ts` `Format` згадано в `export { ..., Format, ... }`, але відсутній `import { Format }` (`TS2304`).
  3. У `types/domain/Format.d.ts` `Format.validate(value: any)` конфліктує з `Model.validate(): boolean` (`TS2416`).
- **Рішення:** Створити patch-реліз `v3.4.1` (`releases/3/4/v3.4.1/`), виправити `.d.ts` та JSDoc-контракт `Format`, оновити версію до `3.4.1` і перевірити `test:all`.
