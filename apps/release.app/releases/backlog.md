# 📋 Беклог Проєкту: release.app

> **Статус:** 🟢 Активний беклог  
> **Шаблон:** `docs/uk/templates/backlog.md`

---

## 🎯 План Релізів

### 🚀 v0.1.0: Global Release Hub & Live Monitor
- [x] Читання реєстру `releases.txt` та автоскан
- [x] Агрегація статусів релізів, тестів та метрик RRS
- [x] Базовий CLI звіт `release-app status`
- [x] OLMUI Web Dashboard (`ReleaseDashboard.js` / `play/index.html`)
- [x] Структурована CLI-таблиця з номерами `#` та Git-гілками
- [x] Детальний перегляд паспорта проєкту за `#` або назвою
- [x] Сортування проєктів за пріоритетом (`--sort=state|rrs|hours`)

### 🚀 v0.2.0: Multi-Level Release Inspector & Quality Gates
- [x] Інтеграція пакету `@nan0web/inspect` (`AuditorModel`)
- [x] `CheckCommand` та `ReleaseAuditor`
- [x] Декомпозиція `DashboardModel` на атомарні моделі (<300 рядків)
- [x] Web Dashboard UX, закладки та Data-Driven Tour

### 🚀 v0.3.0: CLI Release Inspector & Multi-Format Validator (Current)
- [x] Специфікація та паспорти релізу
- [ ] `ValidateCommand` (мульти-форматний вивід `text`, `json`, `nan0`, `csv`)
- [ ] Опція `--output` для збереження звітів

### 🚀 v0.4.0: Task AST Engine & Deterministic CLI Controller (Planned)
- [ ] Заміна RegExp на AST `@nan0web/markdown` (`MDTaskList`, `MDListItem`)
- [ ] Round-Trip валідатор цілісності (Zero-Drift: Raw $\leftrightarrow$ AST Diff)
- [ ] CLI команда `nan0release todo` з 4 форматами виводу (`cli`, `json`, `md`, `text`)
- [ ] Детерміновані мутатори стану `--done="<id|title>"` та `--undo`
- [ ] Атомарний безпечний запис через `this.$db` тільки при 100% проходженні Round-Trip

### 🚀 v0.5.0: Calendar Diary, Rollover & Stale Tasks Radar (Planned)
- [ ] `CalendarReleaseSource` (`arch/diary/{YYYY}/{MM}/{DD}/todo.md`)
- [ ] Підтримка Sol-Calendar (13x28) із затвердженим 13-м місяцем **Відталень**
- [ ] Auto-Rollover незакритих задач (`- [>] [to:tomorrow]`)
- [ ] Stale Tasks Radar (підсвічування задач $\ge 3$ днів)
