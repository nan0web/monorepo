---
version: "0.1.1"
package: "@nan0web/communication.app"
locale: "uk"
status: "done"
---

# Журнал виконання релізу v0.1.1

## Метрики Виконання

| Метрика | Значення |
| :--- | :--- |
| Ітерація | 5 (TDD Green: додано `--autostash` у `git pull --rebase` для безпечного rebase при модифікованому `.sync-state.nan0`) |
| Активні контракти | 7 pass / 0 fail (`task.spec.js`), 5 pass / 0 fail (`CommunicationApp.test.js`) |
| Статус перевірок | Очікується `test:all` |

## Журнал рішень та фідбеку (Append-Only)

- **2026-12-03 (Ітерація 1 — Фідбек Архітектора):** Зафіксовано реальне падіння `nan0com watch --repo . --interval 12` з `Error: Command failed: git fetch / git@gitlab.com: Permission denied (publickey).`. Відкрито патч-реліз `v0.1.1` для дружньої обробки Git/SSH-помилок у `GitTransport` та стійкості `WatchCommand`.
- **2026-12-03 (Ітерація 2 — TDD Green):** Реалізовано `GitTransportError` та `classifyGitError` у `src/infra/GitTransport.js`, а також безпечний цикл опитування з `try/catch` та `maxTicks` у `WatchCommand` (`src/domain/CommunicationApp.js`).
- **2026-12-03 (Ітерація 3 — Фідбек Архітектора щодо UX):** Зафіксовано зауваження, що `nan0com watch` виглядає завислим без анімації прогресу під час `git fetch` та пауз. Додано Задачу 3 у `v0.1.1`: індикація прогресу (`progress` spinner) для фаз `fetching` та `waiting`.
- **2026-12-03 (Ітерація 4 — Зворотний відлік `Waiting Ns`):** За фідбеком Архітектора (`Waiting Ns - N має постійно змінюватися з часом`) додано щосекундний зворотний відлік у `WatchCommand`.
- **2026-12-04 (Ітерація 5 — Фідбек Архітектора щодо `git pull --rebase` та `.sync-state.nan0`):** Зафіксовано реальний збій `Sync warning: Command failed: git pull --rebase` через неіндексовані локальні зміни у `.sync-state.nan0` (після `recordPeerCommit()`). У `GitTransport.fetchAndPullRebase()` та `GitTransport.commitAndPush()` додано прапор `--autostash` (`git pull --rebase --autostash`), щоб локальні зміни автоматично ховалися перед rebase і поверталися після нього. Додано контрактний тест у `task.spec.js`.
