# 📐 Контракти та Архітектура втрачених модулів (`v3.7.4`)

Цей документ описує повні контракти взаємодії, моделі (`Model-as-Schema` / `@typedef`), вхідні/вихідні дані та архітектуру 6 модулів, які імпортуються в `apps/share.app`, але відсутні на диску та в історії Git.

---

## 🗺️ Загальна архітектура взаємодії

```mermaid
flowchart TD
    TC["TranscribeCommand (ModelAsApp)"]
    WTS["WhisperTranscriptionService"]
    TP["TransformPipeline (Cost-Based Graph)"]
    MT["MediaTransformers (Artifact Steps)"]
    IOS["ImageOcrService"]
    DGS["DeepgramTranscriptionService"]
    IOP["ImageOcrPort"]
    ARP["AudioReaderPort"]
    DB["this.$db (@nan0web/db + mounts)"]
    CNAI["@nan0web/cnai (AiStrategy + ~/.nan0web/cnai/_.nan0)"]

    TC -->|"findMatchingFiles (~)"| IOP
    TC -->|"detectArtifactKind(file)"| TP
    TC -->|"isImageFile -> transcribe()"| IOS
    TC -->|"audio/video/url -> transcribe()"| WTS

    IOS -->|"VLM / Strategy"| CNAI
    IOS -->|"Local Vision / Tesseract"| IOP
    IOS -->|"read/save"| DB

    WTS -->|"Deepgram"| DGS
    WTS -->|"pipeline.run()"| TP
    TP -->|"cost-sorted routes"| MT
    MT -->|"translate / VLM"| CNAI
    MT -->|"temp mounts / drop"| DB
    MT -->|"cleanup fallback"| ARP
```

---

## 📦 Базові Типи та Моделі Контрактів (`@typedef` & `Model`)

Усі взаємодії описуються жорсткими контрактами без анонімних `Object` / `any`:

```js
/**
 * @typedef {'url' | 'video' | 'audio' | 'subtitles' | 'transcript' | 'image' | 'pdf' | 'docx' | 'doc' | 'xlsx' | 'pptx' | 'svg' | 'document' | 'unknown'} ArtifactKind
 * @typedef {'tiny' | 'fast' | 'turbo' | 'high'} QualityLevel
 * @typedef {import('@nan0web/ui').Intent} Intent
 * @typedef {import('@nan0web/db').DB} DB
 */

/**
 * Поліморфний артефакт у TransformPipeline.
 * Може описуватися як Model-клас із валідацією полів.
 * @typedef {Object} Artifact
 * @property {ArtifactKind} kind - Тип артефакту.
 * @property {*} value - Дані або шлях/URL артефакту (відповідає kind).
 * @property {Record<string, string | number | boolean>} [meta] - Метадані (мова, формат, джерело).
 */

/**
 * Сегмент розпізнаного або перекладеного контенту (підтримка багатомовних діалогів).
 * @typedef {Object} ContentSegment
 * @property {number} start - Початок у секундах.
 * @property {number} end - Кінець у секундах.
 * @property {string} text - Текст сегмента.
 * @property {string} [language] - Мова конкретного сегмента (для діалогів різними мовами).
 * @property {string | number} [speaker] - Ідентифікатор спікера (при діаризації).
 */

/**
 * Уніфіковані дані результату транскрибації / OCR / екстракції (нейтральне поле `data`).
 * @typedef {Object} ExtractedData
 * @property {string} text - Повний плоский текст.
 * @property {string} [markdown] - Структурований Markdown (для документів/OCR).
 * @property {string} [language] - Домінантна мова або 'multi' для змішаних діалогів.
 * @property {ContentSegment[]} [segments] - Масив сегментів з таймкодами, мовою та спікером.
 */

/**
 * Повернений результат сервісу розпізнавання.
 * @typedef {Object} ServiceResult
 * @property {ExtractedData | null} data - Уніфіковані дані результату.
 * @property {string} [transcriptPath] - Шлях збереженого результату в DB.
 */

/**
 * Жорсткий контекст виконання пайплайну та сервісів.
 * @typedef {Object} PipelineContext
 * @property {DB} db - Інжектована БД (@nan0web/db) з маунтами (включно з tmp/ та абсолютними шляхами).
 * @property {(key: string, params?: Record<string, string | number>) => string} t - Функція локалізації.
 * @property {import('@nan0web/cnai').AiStrategy} [strategy] - Стратегія вибору AI-моделей з ~/.nan0web/cnai/_.nan0.
 */
```

---

## 1. `src/domain/transform/TransformPipeline.js`

Поліморфний рушій побудови та виконання графа трансформацій. **Не прив'язаний** до `Whisper`, `transcript` чи конкретного формату — працює з будь-якими `ArtifactKind` і будь-якими трансформерами.

### Де використовується
- `src/domain/commands/TranscribeCommand.js`: `TransformPipeline.detectArtifactKind(file) === 'url'`
- `src/domain/analysis/WhisperTranscriptionService.js`:
  - `TransformPipeline.detectArtifactKind(url)`
  - `new TransformPipeline({ input, targetType, transformers, context })` → `yield* pipeline.run()`

### Контракт класу `TransformPipeline`

#### `static detectArtifactKind(input: string): ArtifactKind`
Визначає тип артефакту за URL або розширенням файлу:
- `^https?://` → `'url'`
- Відео: `.mp4`, `.mov`, `.mkv`, `.webm`, `.avi` → `'video'`
- Аудіо: `.mp3`, `.m4a`, `.wav`, `.aac`, `.ogg`, `.flac` → `'audio'`
- Субтитри: `.vtt`, `.srt`, `.sbv` → `'subtitles'`
- Транскрипт / структуровані дані: `.json` → `'transcript'`
- Растрові зображення: `.jpg`, `.jpeg`, `.png`, `.webp`, `.heic`, `.tiff`, `.bmp` → `'image'`
- Векторна графіка (текст + XML): `.svg` → `'svg'`
- Документи та таблиці з текстом:
  - `.pdf` → `'pdf'`
  - `.docx` → `'docx'`
  - `.doc` → `'doc'`
  - `.xlsx`, `.xls` → `'xlsx'`
  - `.pptx`, `.ppt` → `'pptx'`
  - `.txt`, `.md`, `.markdown`, `.html`, `.epub`, `.odt`, `.rtf`, `.csv` → `'document'`
- Інше → `'unknown'`

#### `constructor(options: TransformPipelineOptions)`
```js
/**
 * @typedef {Object} TransformPipelineOptions
 * @property {string | Artifact} input - Початковий вхід або готовий Artifact.
 * @property {ArtifactKind} targetType - Цільовий тип артефакту.
 * @property {BaseTransformer[]} transformers - Набір доступних трансформерів.
 * @property {PipelineContext} context - Контекст виконання (db, t, strategy).
 */
```

#### `planRoutes(fromKind: ArtifactKind, toKind: ArtifactKind): TransformerRoute[]` (Cost-Based Graph)
1. Будує **граф усіх можливих трансформацій** `fromKind → ... → toKind` на основі `transformers`.
2. Кожен трансформер надає оцінку витрат ресурсів `estimateCost(artifact, context): number` (або статичний/динамічний `cost`, що враховує час, мережу, вартість API, наявність локальних утиліт чи ключів, умови запуску). Трансформер може повернути `Infinity`, якщо умови не виконані (напр., немає ключа чи утиліти).
3. Для кожного маршруту підраховується сумарний бал витрат ресурсів (`totalCost = sum(step.cost)`).
4. Усі валідні маршрути (`totalCost < Infinity`) сортуються за зростанням `totalCost` (найменші витрати ресурсів — перші в масиві).

#### `async *run(): AsyncGenerator<Intent, Artifact | null, any>`
- Проходить по відсортованому масиву маршрутів (`planRoutes`):
  1. Запускає перший (найдешевший) маршрут, послідовно передаючи `Artifact` крізь кроки (`yield* step.run(currentArtifact, context)`).
  2. Якщо поточний маршрут повернув `null` (напр., субтитри відсутні на сервері), переходить до наступного маршруту в масиві.
  3. Прокидає всі `Intent` (`show`, `progress`, `log` з `@nan0web/ui`) вгору через `yield*`.
  4. Повертає фінальний `Artifact` (цільового `targetType`) або `null`, якщо жоден маршрут не дав результату.

---

## 2. `src/domain/transform/MediaTransformers.js`

Кожен трансформер наслідує базовий контракт `BaseTransformer` (модель `Model` із валідацією полів конфігу):
- `from: ArtifactKind`
- `to: ArtifactKind`
- `cost: number` (базові витрати ресурсів) + `estimateCost(artifact, context): number`
- `async *run(artifact: Artifact, context?: PipelineContext): AsyncGenerator<Intent, Artifact | null, any>`

### Конфіг-моделі та контракти трансформерів

1. **`UrlToSubtitlesTransformer`** (`from: 'url'`, `to: 'subtitles'`, низький `cost`, напр. `10`)
   - Конфіг (`UrlToSubtitlesOptions` Model): `{ downloader?: YouTubeDownloader, tempDir?: string, language?: string, cookies?: string | boolean, db?: DB }`
   - Дія: викликає `YouTubeDownloader.downloadSubtitles(...)`. Якщо субтитрів немає — повертає `null` (тригерить перехід до наступного маршруту в `TransformPipeline`).

2. **`SubtitlesToTranscriptTransformer`** (`from: 'subtitles'`, `to: 'transcript'`, `cost: 1`)
   - Дія: парсить `.vtt` / `.srt` / `.sbv` у `{ kind: 'transcript', value: ExtractedData }`. Видаляє тимчасовий файл субтитрів через `db.dropDocument(...)`.

3. **`UrlToAudioTransformer`** (`from: 'url'`, `to: 'audio'`, `cost: 30`)
   - Конфіг (`UrlToAudioOptions` Model): `{ downloader?: YouTubeDownloader, tempDir?: string, cookies?: string | boolean, db?: DB }`
   - Дія: викликає `YouTubeDownloader.downloadAudio(...)`, повертає `{ kind: 'audio', value: audioPath }`.

4. **`UrlToVideoTransformer`** (`from: 'url'`, `to: 'video'`, `cost: 50` — дорожче за аудіо)
   - Конфіг (`UrlToVideoOptions` Model): `{ downloader?: YouTubeDownloader, tempDir?: string, cookies?: string | boolean, saveVideo?: boolean, db?: DB }`
   - Дія: викликає `YouTubeDownloader.downloadVideo(...)`, повертає `{ kind: 'video', value: videoPath }`.

5. **`VideoToAudioTransformer`** (`from: 'video'`, `to: 'audio'`, `cost: 15`)
   - Конфіг (`VideoToAudioOptions` Model): `{ splitter?: AudioSplitter, tempDir?: string, db?: DB }`
   - Дія: формує шлях у `tempDir` (усі крапки `.` у базовому імені замінюються на `_`, вимога тесту `MediaDownloadModel.spec.js`), викликає `AudioSplitter.extractAudio(...)`.

6. **`SpeechToTextTransformer`** (`from: 'audio'`, `to: 'transcript'`, `cost: 40`)
   - Конфіг (`SpeechToTextOptions` Model): `{ provider?: string, providerService?: object, splitter?: AudioSplitter, tempDir?: string, convertFormat?: string, runFn: (artifact: Artifact) => AsyncGenerator<Intent, Artifact, any>, db?: DB }`
   - Дія: за потреби конвертує формат через `AudioSplitter.convertAudio(...)`, викликає `yield* this.runFn(artifact)` (без перевірок `Symbol.asyncIterator`, бо жорсткий контракт гарантує `AsyncGenerator`), очищає тимчасовий файл через `db` / `cleanup`.

7. **`TranscriptTranslateTransformer`** (`from: 'transcript'`, `to: 'transcript'`, `cost: 20`)
   - Конфіг (`TranscriptTranslateOptions` Model): `{ targetLanguage: string, translator?: (data: ExtractedData, lang: string, context: PipelineContext) => Promise<ExtractedData>, strategy?: AiStrategy }`
   - Дія: переклад залежить від налаштувань (`~/.nan0web/cnai/_.nan0` / `@nan0web/cnai` `AiStrategy` або інжектований `translator`). Якщо в налаштуваннях переклад/стратегія активна — перекладає `text` та `segments` (зберігаючи структуру `ContentSegment`); якщо провайдер перекладу не налаштований — повертає оригінал з попередженням через `yield show(...)`.

---

## 3. `src/ports/AudioReaderPort.js`

### Де використовується
- `src/domain/analysis/WhisperTranscriptionService.js` (`removeTempFile`)

### Контракт доступу до файлів через `this.$db`
- Будь-які читання, збереження та видалення файлів у домені мають відбуватися **через `this.$db` та налаштовані маунти** (напр. маунт для `tmp` або абсолютного шляху), а не в обхід `this.$db` через голий `node:fs`.
- `AudioReaderPort.removeTempFile(filePath: string, db?: DB): Promise<void>`:
  - Якщо передано `db` — видаляє документ через `await db.dropDocument(filePath)` (або `db.rm` у маунті).
  - Тільки на рівні фізичного порту, якщо шлях поза монтованим віртуальним коренем і використовується зовнішнім CLI (`yt-dlp` / `ffmpeg`), порт мапить шлях через `db` або виконує безпечне прибирання тимчасового артефакту.

---

## 4. `src/ports/ImageOcrPort.js`

### Де використовується
- `src/ports/index.js` (`export { ImageOcrPort }`)
- `src/domain/commands/TranscribeCommand.js` (`ImageOcrPort.getHomeDir()`)
- `src/domain/analysis/ImageOcrService.js`

### Контракт класу `ImageOcrPort`
```js
/**
 * @typedef {Object} OcrPortOptions
 * @property {string} [language='auto'] - Мова або 'auto' (також підтримка мультимовних документів).
 * @property {QualityLevel} [quality='turbo'] - Наскрізна шкала якості: tiny | fast | turbo | high.
 * @property {string} [provider] - Конкретний рушій (з AiStrategy або CLI-прапора).
 * @property {string} [apiKey] - Ключ API (якщо не підтягнутий з AiStrategy / ~/.nan0web/cnai/_.nan0).
 * @property {import('@nan0web/cnai').AiStrategy} [strategy] - Стратегія @nan0web/cnai.
 */
```
- `static getHomeDir(): string` — повертає домашню директорію (`os.homedir()`), щоб `TranscribeCommand` не імпортував `node:os`.
- `static async recognize(filePath: string, options?: OcrPortOptions): Promise<ExtractedData>`:
  - Локальні CLI-рушії: macOS `vision` (Swift/Vision) або `tesseract`.
  - Хмарні VLM/OCR (при виборі стратегії `high` або хмарного провайдера): делегуються через `@nan0web/cnai` (`AiStrategy`, налаштування у `~/.nan0web/cnai/_.nan0`).
  - Повертає `ExtractedData` (`{ text, markdown?, language, segments? }`).

---

## 5. `src/domain/analysis/ImageOcrService.js`

### Де використовується
- `src/domain/commands/TranscribeCommand.js`:
  - `this.$ocrService.transcribe({ url, language, quality, provider, apiKey, db })`
  - **Примітка (виправлення в `TranscribeCommand.js`):** прибрати хардкод `rawProvider === 'mlx' || rawProvider === 'auto' ? 'vision' : rawProvider` — провайдер для OCR має визначатися через конфігурацію/`AiStrategy` або дефолт самого `ImageOcrService`.

### Контракт класу `ImageOcrService`
- **`static async *transcribe(options: OcrServiceOptions): AsyncGenerator<Intent, ServiceResult, any>`**
  - `options`: `{ url: string, language?: string, quality?: QualityLevel, provider?: string, apiKey?: string, db: DB, ocrPort?: typeof ImageOcrPort, strategy?: AiStrategy }`
  - Читання/перевірка вхідного зображення та збереження кешу/результату відбувається **виключно через `options.db` (`this.$db`)**.
  - Провайдер і ключ за замовчуванням підвантажуються з налаштувань `@nan0web/cnai` (`AiStrategy`, `~/.nan0web/cnai/_.nan0`), якщо не перевизначені явно.
  - Повертає `{ data: ExtractedData }` (`data` замість `whisperJson`).

---

## 6. `src/domain/analysis/DeepgramTranscriptionService.js`

### Де використовується
- `src/domain/analysis/WhisperTranscriptionService.js`
- `src/domain/commands/TranscribeCommand.js`

### Контракт класу `DeepgramTranscriptionService`
- **`static async *transcribe(options: DeepgramServiceOptions): AsyncGenerator<Intent, ServiceResult, any>`**
  - `options`: `{ url: string, language?: string, quality?: QualityLevel, apiKey?: string, diarize?: boolean, durationSec?: number, transcriptPath?: string, db: DB, fetch?: typeof globalThis.fetch, strategy?: AiStrategy }`
  - **Шкала якості (`QualityLevel` → Deepgram модель):**
    - `tiny` → `base`
    - `fast` → `nova-2`
    - `turbo` | `high` → `nova-3`
  - **Багатомовність та діаризація:**
    - Підтримка `detect_language=true` при `language: 'auto'` або мультимовних діалогів (`utterances` / `paragraphs` з `speaker` та `language` у кожному `ContentSegment`).
  - **Ключ API та збереження:**
    - Ключ береться з `options.apiKey` → налаштувань `@nan0web/cnai` (`~/.nan0web/cnai/_.nan0`) → `process.env.DEEPGRAM_API_KEY`.
    - Читання аудіофайлу (або передача потоку) і збереження результатів — через `options.db`.
  - **Генератор (`Intent`):**
    - `yield progress('...Deepgram...', ...)` (з `@nan0web/ui`) та `yield show(...)`.
  - **Повернення (`ServiceResult`):** `{ data: ExtractedData, transcriptPath }` (нейтральне поле `data` замість `whisperJson`).

---

## 🔧 Супутні правки в існуючих файлах (для узгодження контракту)

Після затвердження цих контрактів у `v3.7.4` також потрібно синхронізувати:
1. `src/domain/analysis/WhisperTranscriptionService.js`:
   - Прибрати зайву перевірку `gen && typeof gen[Symbol.asyncIterator] === 'function'` — використовувати чистий `yield* sttFn(...)`.
   - Уніфікувати повернення на `{ data, transcriptPath }` (або сумісний аліас, якщо інші команди ще очікують `whisperJson`, із поступовою міграцією).
2. `src/domain/commands/TranscribeCommand.js`:
   - Прибрати хардкод `ocrProvider = rawProvider === 'mlx' || rawProvider === 'auto' ? 'vision' : rawProvider`.
   - Використовувати шкалу `tiny | fast | turbo | high` у відображенні моделі та мапінгу Deepgram.
