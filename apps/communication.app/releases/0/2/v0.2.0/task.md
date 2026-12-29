---
version: "0.2.0"
package: "@nan0web/communication.app"
locale: "uk"
status: "planned"
rrs_target: 340
target_files:
  - "src/domain/FractalContactBookModel.js"
  - "src/domain/ChatSearchModel.js"
  - "src/domain/MediaPolicyModel.js"
  - "src/domain/MediaPolicyModel.test.js"
  - "releases/0/2/v0.2.0/task.spec.js"
  - "releases/0/2/v0.2.0/user.md"
---

# 🚀 Release v0.2.0 — Data-Driven Circles, Search & Media Policy (`@nan0web/communication.app`)

> **Місія релізу:** Перенести налаштування кіл у data-driven конфігурацію, реалізувати миттєвий локальний пошук (`ChatSearchModel`) та політики медіа/томів (`MediaPolicyModel`).

---

## 1. Декомпозиція Задач

### Задача 1. Data-driven `CANONICAL_CIRCLES` (`FractalContactBookModel`)
- Прибрати хардкод `CANONICAL_CIRCLES` у `src/domain/FractalContactBookModel.js`.
- Налаштування кіл має бути динамічним через data-driven архітектуру (`this.$db` / конфіг) та CLI-команди.

### Задача 2. Локальний інвертований індекс та пошук (`ChatSearchModel`)
- Реалізувати локальний інвертований індекс (`< 5 мс`) для миттєвого пошуку по чату та документах.
- **Контракт:** Пошук по індексу повертає результати за `< 5 мс` на репрезентативному обсязі чату.

### Задача 3. Кастомізація стилів, Медіа та Volumes (`MediaPolicyModel`)
- Описати конфігурацію `_.nan0` чату:
  - `theme`: кастомні стилі чату (бекграунд, шрифт, палітра);
  - `media`: стиснення `WebP` (рівні `60/75/90/100`), `Opus`, CAS `sha256` вказівники;
  - `volumes`: монтування зовнішніх дисків (R2/S3 або локальний SSD) зі статусом `ONLINE/OFFLINE`.
- **Контракт:** Невалідні рівні якості або невідомі формати відхиляються схемою моделі.

## Target Files
- `src/domain/FractalContactBookModel.js`
- `src/domain/ChatSearchModel.js`
- `src/domain/MediaPolicyModel.js`
- `src/domain/MediaPolicyModel.test.js`
- `src/domain/ChatRepoModel.js`
- `src/domain/CommunicationApp.js`
- `src/domain/CommunicationApp.test.js`
- `releases/0/2/v0.2.0/task.spec.js`
- `releases/0/2/v0.2.0/user.md`
