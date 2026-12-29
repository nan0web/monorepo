---
title: "Pipeline: Unsupported provider \"{provider}\" та форматування розміру контексту"
status: backlog
locale: uk
priority: high
---

# Pipeline: `Unsupported provider "{provider}"` та форматування розміру контексту

## 1. `Unsupported provider "{provider}"` при запуску `llimo3 pipeline run app`

### Симптом
При запуску `llimo3 pipeline run app` усі моделі з `@hetzner` у каскаді падають із помилкою:
```text
Model Qwen/Qwen4-35B-A3B@hetzner failed: Unsupported provider "{provider}"
```
При цьому `@hetzner` працює в інших командах (наприклад, `llimo3 strategy edit` / чат), а в повідомленні про помилку не підставляється плейсхолдер `{provider}`.

### Очікувана поведінка
- Пайплайн `llimo3 pipeline run` коректно ініціалізує провайдер `@hetzner` (так само, як основний чат/стратегія).
- Повідомлення про непідтримуваний провайдер коректно інтерполює `{provider}` (наприклад, через `t(..., { provider })`).

---

## 2. Форматування розміру інжектованих файлів у `ChatSessionModel.js`

### Симптом
У `apps/llimo.v3/src/domain/app/ChatSessionModel.js:79` шаблон:
```js
injected_files_summary: 'Injected {count} files into context ({bytes} bytes)',
```
виводить сире число байтів: `Injected 4 files into context (23800 bytes)`.

### Очікувана поведінка
- Форматувати розмір у читабельному вигляді: `23,800B` або `24KB` (наприклад, `Injected 4 files into context (24KB)` або `23,800B`).
