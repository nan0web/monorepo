# Фінальний план v3: `@nan0web/communication.app` (`nan0com`)

> **Призначення (НаМір):** Єдиний кросплатформний OLMUI-інструмент (`Windows` / `Linux` / `macOS`), який збирає зовнішню комунікацію з різних каналів у єдиний Git/Markdown-формат, розшифровує аудіо через `visnyk` (`share.app`), опційно виправляє помилки транскрипції через `@nan0web/cnai` і структурує потік у **різні щоденники, проєкти або календарі** (`packages/calendar/`).

---

## Крок 0 — Передумова перед початком коду (у новому чаті)

> [!IMPORTANT]
> **Спочатку закрити поточні зміни `apps/communication.app/`:**
> У `src/nan.web` зараз є гілка `pr-1` (`d121eaea`) **і** незакомічені зміни в `apps/communication.app/` (`package.json`, `releases/0/1/v0.1.0/*`, `releases/0/1/v0.1.1/task.spec.js`, `src/domain/ChatRepoModel.js`, `src/domain/CommunicationApp.js`, `src/domain/CommunicationApp.test.js`, `types/`).
> **Порядок:** спершу злити/опублікувати відкритий PR по `nan0com` і закомітити поточний стан на `main`, і лише після цього стартувати Фазу 1 — без жодних merge-конфліктів.

> [!NOTE]
> **`mova.app` — окрема задача на пізніше.**
> `git push --force` сам по собі не видаляє локальні файли, але `git reset --hard` / `git clean` (у `reflog` є `reset: moving to origin/main`) міг прибрати незакомічену теку. Якщо `mova.app` ніколи не була в `git log`, перевірити локальні знімки й кеш IDE **до перезапису диска**:
> ```bash
> tmutil listlocalsnapshots /
> ls -la ~/Library/Application\ Support/Code/User/History/ 2>/dev/null | head
> ```

---

## Кросплатформність (`Windows` / `Linux` / `macOS`)

| Компонент | macOS | Linux | Windows |
| :--- | :--- | :--- | :--- |
| Ядро `communication.app` (Node.js ESM, `@nan0web/db-fs`) | ✅ | ✅ | ✅ |
| `sigtop` (Signal Desktop export, Go-бінарник) | ✅ (`brew` / `/opt/homebrew/bin/sigtop`) | ✅ (`PATH`) | ✅ (`sigtop.exe` у `PATH`) |
| Транскрибація через `visnyk` (`share.app`) | `mlx` (Apple Silicon) або `deepgram` | `deepgram` (або локальний Whisper-провайдер) | `deepgram` (або локальний Whisper-провайдер) |
| AI (`fix` / `translate`) через `@nan0web/cnai` | ✅ | ✅ | ✅ |
| `ViberProvider` (SQLCipher `viber.db`) | ✅ | ✅ | ✅ |

У `SignalProvider` пошук бінарника робиться через кросплатформний `resolveBinary('sigtop')` (перевіряє `PATH`, на Windows `sigtop.exe`, на macOS також `/opt/homebrew/bin/sigtop` і `/usr/local/bin/sigtop`).

---

## Architecture Overview

```mermaid
flowchart LR
    subgraph Channels ["Канали (ChatSourceProvider — відкритий реєстр)"]
        SIG["signal<br/>(sigtop / folder)"]
        VIB["viber<br/>(prompt / env / file)"]
        MAIL["email<br/>(@nan0web/mail)"]
        EXT["telegram · whatsapp · facebook<br/>· youtube · phone · ..."]
    end

    subgraph Core ["communication.app (OLMUI / ModelAsApp)"]
        SYNC["Ingest & Merge<br/>(timestamp ISO 8601 + TZ,<br/>getters date/time/tz,<br/>dual ID, escaping, verified)"]
        TR["Transcribe<br/>(visnyk: --provider, --model,<br/>--language, --quality)<br/>+ .txt / .sbv / .srt / .vtt"]
        AI["Fix / Translate (opt-in)<br/>(@nan0web/cnai)"]
        OUT["Структурування<br/>(Crystallize / Router)"]
    end

    subgraph Targets ["Цільові простори"]
        DIARY["Щоденники<br/>(arch/diary/, ...)"]
        PROJ["Проєкти<br/>(Git-репо, docs/)"]
        CAL["Календарі<br/>(packages/calendar/)"]
    end

    SIG --> SYNC
    VIB --> SYNC
    MAIL --> SYNC
    EXT -.-> SYNC
    SYNC --> TR --> AI --> OUT
    OUT --> DIARY
    OUT --> PROJ
    OUT --> CAL
```

---

## Proposed Changes (3 фази)

### Фаза 1 — Модель + `SignalProvider` + `visnyk transcribe` + `nan0com` API для субагентів

#### 1. Єдиний контракт `MDChatMessage` і `ChatMarkdown`
**Місце:** перенести у `src/nan.web/apps/communication.app/src/domain/chat/` (`MDChatMessage.js`, `ChatMarkdown.js`, тести), а в `arch/diary/chat/` залишити тонкі реекспорти для сумісності.

- **Єдине джерело правди для часу:** `timestamp` (ISO 8601 з мілісекундами та таймзоною, напр. `2026-12-20T08:29:13.000+02:00` або `2026-12-20T06:29:13.000Z`).
- **`date`, `time`, `tz` — справжні `get` (getters)**, що обчислюються з `this.timestamp` (без дублювання стану):
  ```js
  /** @returns {string} 'YYYY-MM-DD' */
  get date() { ... }
  /** @returns {string} 'HH:MM:SS.sss' */
  get time() { ... }
  /** @returns {string} '+02:00' або 'Z' */
  get tz() { ... }
  ```
- **Відкритий тип каналу:**
  ```js
  /** @typedef {'signal'|'viber'|'email'|'telegram'|'whatsapp'|'facebook'|'local'|string} ChatChannel */
  ```
  Жодних закритих enum-обмежень — будь-який новий канал реєструється як `ChatSourceProvider`.
- **Подвійний ID:**
  - `id` — людиночитний монотонний номер (`#0001`..`#9999`, `#10000`... із нормалізацією `1 === 001 === 0001` при пошуку).
  - `ref` — незмінний UID (`20261220T082913000+0200-a1b2` або ім'я файлу) для дедуплікації при `append`.
- **Екранування спецсимволів:** на початку рядків тіла повідомлення екрануються службові маркери парсера (`\### `, `\<!-- `, `\> raw: `, `\> <lang>: `); багаторядкові `raw` і `translations.<lang>` серіалізуються з `> ` на кожному рядку.
- **Збереження `verified`:** `<!-- verified: true -->` (лише коли `true`).
- **Методи `ChatMarkdown`:** `findMessage(id)`, `correct(id, text)`, `batchCorrect(patches)`, `setTranslation(id, lang, text)`, `mergeMessages(incoming)`, `getContext(id, window)`, `lint()`, геттер `stats` (контракт `ChatStats`).
- **i18n:** усі повідомлення про помилки та підказки через `static UI = { ... }` і `this._.t(...)`.

#### 2. `ChatSourceProvider` + `SignalProvider`
- `src/nan.web/apps/communication.app/src/domain/providers/ChatSourceProvider.js` — базовий контракт (`name`, `check()`, `export(opts)`, `normalize(srcDir)`), i18n.
- `src/nan.web/apps/communication.app/src/domain/providers/SignalProvider.js`:
  - кросплатформний пошук `sigtop`;
  - режим `export` (обгортка над `sigtop`) і `normalize` (наявна тека як `signal-msg-19-22/`);
  - розпізнавання готових транскриптів поруч із аудіо: **`.txt`, `.sbv`, `.srt`, `.vtt`** (щоб не транскрибувати повторно вже наявні субтитри/транскрипти!).

#### 3. Інтеграція з `visnyk` (`share.app`) — `TranscribeCommand`
```bash
nan0com transcribe --path <dir> [--provider mlx|deepgram] [--model turbo] [--language auto|uk|en|ru] [--quality medium]
```
- Знаходить усі `audioPending` повідомлення (аудіо без `.txt`/`.sbv`/`.srt`/`.vtt`).
- Прокидає `--provider`, `--model`, `--language`, `--quality` та інші важливі параметри у `visnyk` / `WhisperTranscriptionService.transcribe`.
- Записує отриманий текст у відповідні `.md` файли зі збереженням `timestamp` і `ref`.

#### 4. CLI команди `nan0com` (OLMUI / `ModelAsApp`)
| Команда | Призначення |
| :--- | :--- |
| `nan0com export --provider <channel> --out <dir>` | Експорт сирих чатів (напр. `signal` через `sigtop`). |
| `nan0com import --provider <channel> --src <dir> --out <dir> [--force]` | Імпорт у **merge**-режимі (без `rm -rf`). |
| `nan0com append --src <dir> --out <dir> [--provider signal]` | Інкрементальне доповнення новими повідомленнями. |
| `nan0com transcribe --path <dir> [--provider ...] [--model turbo] [--language auto] [--quality medium]` | Транскрибація аудіо без `.txt`/`.sbv`/`.srt`/`.vtt`. |
| `nan0com list --dir <dir> [--unverified] [--json]` | Перелік чатів для планування субагентів. |
| `nan0com stats --path <file-or-dir> [--json]` | Контракт `ChatStats` (JSON). |
| `nan0com get --file <f> --id <id> [--window 3] [--json]` | Повідомлення + контекст сусідів. |
| `nan0com correct --file <f> --id <id> (--text "..." \| --stdin)` | Виправлення одного повідомлення (`raw` зберігається). |
| `nan0com batch-correct --file <f> --patch <fixes.json>` | Пакетне виправлення за один запис. |
| `nan0com lint --path <file-or-dir> [--json]` | Перевірка round-trip, унікальності ID, екранування. |

#### Контракт `ChatStats` (приклад JSON)
```json
{
  "path": "arch/diary/in/signal-msg-19-22/2026-12-20/a.md",
  "total": 48,
  "in": 21,
  "out": 23,
  "unknown": 4,
  "text": 0,
  "voice": 46,
  "audioPending": 0,
  "image": 2,
  "email": 0,
  "verified": 0,
  "unverified": 48,
  "channels": ["signal"],
  "range": {
    "from": "2026-12-20T08:29:13.000+02:00",
    "to": "2026-12-20T22:14:05.000+02:00"
  }
}
```

---

### Фаза 2 — `@nan0web/cnai` (`fix` / opt-in `translate`) + `ViberProvider`
- `nan0com fix --file <f> [--provider <cnai>] [--model <id>] [--window 3]` — контекстне виправлення помилок транскрипції **без зміни мови**.
- `nan0com translate --file <f> --lang <code> [--from auto]` — **лише за явним запитом** через `@nan0web/cnai`.
- `ViberProvider` — інтерактивний `Password` prompt (UI-CLI) або `VIBER_DB_KEY` / `--key-file` (секрет не зберігається).

### Фаза 3 — `EmailProvider` + Маршрутизація в щоденники / проєкти / календарі
- `EmailProvider` поверх [`@nan0web/mail`](file:///Users/i/src/nan.web/packages/mail/src/) (`MailDB`, `Email`, `Attachment`).
- Розширення `CrystallizeModel` для маршрутизації структурованих блоків у **щоденники**, **проєкти** або **календарі** (`packages/calendar/`).

---

## Verification Plan

### Automated Tests
1. Unit-тести `MDChatMessage` / `ChatMarkdown` (`node --test`):
   - `timestamp` ISO 8601 + TZ і коректність getters `date`, `time`, `tz`;
   - подвійний ID (`#0001`..`#1500`, `normalizeId('1') === normalizeId('0001')`, стабільний `ref`);
   - відкриті значення `channel` (`signal`, `viber`, `email`, `telegram`, `whatsapp`, `facebook`);
   - екранування службових префіксів та багаторядкові `raw` / `translations`;
   - збереження `verified: true` при round-trip;
   - `mergeMessages()`, `batchCorrect()`, `stats`, `lint()`;
   - розпізнавання готових транскриптів `.txt`, `.sbv`, `.srt`, `.vtt`.
2. Тести команд `nan0com` у `src/nan.web/apps/communication.app/` (`npm test` та `npm run test:all`).

### Manual Verification
1. `nan0com stats --path arch/diary/in/signal-msg-19-22/2026-12-20/a.md --json`
2. `nan0com lint --path arch/diary/in/signal-msg-19-22`
3. Повторний `nan0com append` на ту саму теку — 0 дублікатів, усі правки збережено.
