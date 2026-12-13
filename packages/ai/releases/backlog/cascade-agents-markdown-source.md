---
type: refactor
status: backlog
title: "InstallApp: винести cascade-agents.md з JS у мультимовні Markdown-файли"
locale: uk
models:
  - InstallApp
---

# 🛠️ Завдання: Прибрати хардкод `cascade-agents.md` з `InstallApp.js`

## Проблема
Зараз у `packages/ai/src/domain/InstallApp.js` (`getGlobalRuleContent()`) вміст глобального правила `cascade-agents.md` захардкоджено масивом рядків у JavaScript-файлі. Це архітектурна помилка:
1. Порушує принцип єдиного джерела правди (текст правила має жити у `.md`, а не в коді).
2. Унеможливлює просту мультимовність (i18n).

## Що треба зробити
1. Винести `cascade-agents.md` у мультимовні Markdown-джерела (наприклад, `docs/{locale}/rules/cascade-agents.md` або ресурси пакета `@nan0web/ai`).
2. У `InstallApp.syncGlobalRule()` копіювати/читати відповідний `.md` файл для поточної локалі безпосередньо замість `getGlobalRuleContent()`.
3. Додати контрактний тест у реліз, що перевіряє копіювання правила з `.md` для різних локалей.
