---
release: "v3.8.0"
status: "planned"
intent: "Додати команду `visnyk speak` (TTS) як уніфіковану обгортку над найкращими локальними та хмарними рушіями за наскрізною шкалою `--quality`"
---

# Реліз `v3.8.0`: Уніфікований TTS (`visnyk speak`)

## 🎯 Мета

Реалізувати команду `visnyk speak <input>` (текст, `.txt`, `.md` або `stdin`) для синтезу мовлення (Text-to-Speech) за тією ж архітектурою портів і наскрізної шкали `--quality`, що й для STT (`Whisper`) та OCR (`Vision` / `VLM`).

## 🧭 Наскрізна шкала `--quality` для TTS

| Рівень (`--quality`) | Legacy-аліас | Провайдер / Рушій | Коли використовувати |
| :--- | :--- | :--- | :--- |
| **`fast`** | `tiny` | Нативний macOS **`say`** | Миттєве озвучення сповіщень і чернеток (0 MB на диску, 0 VRAM). |
| **`lite`** | `small` | **`Piper TTS`** (локальний ONNX) | Легкий та швидкий офлайн-синтез з підтримкою `uk` (`uk_UA-ukrainian_tts-medium`), `ru`, `en`, `es`, `fr`. |
| **`turbo`** *(default)* | `turbo` | **`Kokoro-82M`** (`mlx-audio`) для `en/es/fr` + **`Piper TTS`** для `uk/ru` | Оптимальний баланс природного звучання та швидкості на Apple Silicon. |
| **`deep`** | `large` | Хмарні флагмани (**OpenAI `tts-1-hd` / ElevenLabs**) | Максимальна виразність для публікацій, відео та подкастів. |

## 🏗️ Архітектурні вимоги (OLMUI & Порти)

1. **Доменна модель (`SpeakCommand` / `SpeakModel`):**
   - Наслідує `ModelAsApp` (`static field = { help, default }`), без процедурних `node:fs`/`child_process` у домені.
   - Підтримує вхід (**симетрія `STT <-> TTS`**): рядок тексту, `.md`/`.txt` (очищення Markdown-розмітки), а також усі формати виводу STT — **`.sbv`, `.srt`, `.vtt`, `.json`** (екстракція тексту без таймкодів або синхронне озвучення).
   - **Мовна маршрутизація та ескалація (`Language-Aware Fallback`):** вибір рушія залежить від `--lang`. Якщо для обраної мови (напр. `uk`) немає рушія на рівні `fast` або `lite`, система автоматично піднімає рівень до найближчого доступного (`fast → lite → turbo → deep`), про що інформує в консолі.
   - Параметри: `--quality` (`fast`/`lite`/`turbo`/`deep` + аліаси), `--lang` (`uk`, `en`, `es`, `fr`, `ru`, auto-detect), `--voice`, `--provider` (`auto`, `say`, `piper`, `kokoro`, `openai`), `--out` (`.wav` / `.mp3` / `.m4a`), `--play` (відтворення одразу).
2. **Порти та Адаптери (`src/ports/TtsPort.js`, `src/domain/audio/TtsService.js`):**
   - Інжектований `this.$ttsService` за аналогією з `this.$whisperService` та `ImageOcrService`.
   - Автоматичний fallback: якщо обраний рушій не встановлений (напр. немає `mlx-audio` для `Kokoro`), чітке повідомлення з підказкою встановлення або перехід на `piper` / `say`.
3. **Каскадний конфіг (`_/visnyk.nan0` через `this.$db`):**
   - Секція `tts:` з налаштуванням дефолтного провайдера, голосу та мови для кожної якості.
4. **UX та Прогрес:**
   - Монотонний прогрес-бар (`id: 'tts'`) для пакетного озвучення (напр. розділів книги або списку `.md` файлів).
   - Підсумковий звіт: тривалість аудіо, витрачений час, використаний рушій/голос та вихідний файл.

## Target Files

1. `src/ports/ImageOcrPort.js` `[MODIFY]` — кешування скомпільованого `swiftc -O` бінарника.
2. `src/ports/ImageOcrPort.spec.js` `[NEW]` — unit-тести кешування бінарника.

## ✅ Критерії прийомки

- [ ] Сценарні та контрактні тести (`task.spec.js`) на In-Memory `@nan0web/db` з моком `TtsPort`.
- [ ] `visnyk speak "Привіт, світе" --quality fast` працює на macOS без додаткових залежностей.
- [ ] `visnyk speak out.sbv --quality turbo --lang uk` коректно парсить субтитри без таймкодів і озвучує українською (або ескалує на `deep`, якщо локальний рушій для мови відсутній).
- [ ] `pnpm --filter @nan0web/share.app run test:all` та `release:validate` проходять без помилок.
