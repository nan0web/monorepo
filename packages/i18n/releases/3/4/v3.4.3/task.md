---
version: 3.4.3
type: patch
status: done
locale: uk
models:
  - I18nInspector
---

# 🐛 Patch: Паритет словників у I18nInspector та синхронізація версії (v3.4.3)

## 🏁 Overview (Огляд)

Вирівнює версію `@nan0web/i18n` відносно вже опублікованого `3.4.2` в npm та фіксує перевірку паритету словників (`data/_/t`, `data/_/langs`, `data/<locale>/_/t`) у `I18nInspector`.

## 🎯 Definition of Done

1. `package.json` піднято з `3.4.1` до `3.4.3` (вище за опублікований в npm `3.4.2`).
2. `I18nInspector` містить методи `_toVocabMap` та `_checkParity` і ключі UI `missing_base_vocab`, `missing_langs`, `parity_missing_key`.
3. Контрактний тест `releases/3/4/v3.4.3/task.spec.js` підтверджує поведінку `_toVocabMap` та `_checkParity`.

## Target Files
- `package.json`
- `src/domain/I18nCliApp.js`
- `src/inspect/I18nInspector.js`
- `types/inspect/I18nInspector.d.ts`
- `releases/3/4/v3.4.3/task.md`
- `releases/3/4/v3.4.3/user.md`
- `releases/3/4/v3.4.3/task.spec.js`
