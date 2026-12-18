---
version: 3.7.4
type: patch
status: done
locale: uk
models:
  - TransformPipeline
  - MediaTransformers
  - AudioReaderPort
  - ImageOcrPort
  - ImageOcrService
  - DeepgramTranscriptionService
---

# 🔧 Реліз `v3.7.4`: Відновлення поліморфного пайплайну трансформацій, OCR та Deepgram STT

## 🎯 Мета

Відновити 6 відсутніх модулів, на які посилаються проіндексовані та модифіковані файли (`WhisperTranscriptionService.js`, `TranscribeCommand.js`, `ports/index.js`, `MediaDownloadModel.spec.js`), після попереднього узгодження їхніх контрактів у [`contracts.md`](./contracts.md).

## 📦 Модулі до відновлення

1. `src/domain/transform/TransformPipeline.js` `[NEW]`
2. `src/domain/transform/MediaTransformers.js` `[NEW]`
3. `src/ports/AudioReaderPort.js` `[NEW]`
4. `src/ports/ImageOcrPort.js` `[NEW]`
5. `src/domain/analysis/ImageOcrService.js` `[NEW]`
6. `src/domain/analysis/DeepgramTranscriptionService.js` `[NEW]`

## ✅ Критерії прийомки (Definition of Done)

- [x] Узгоджено архітектуру та контракти у [`contracts.md`](./contracts.md).
- [x] Створено контрактні тести у `task.spec.js` (TDD Red → Green) на In-Memory `@nan0web/db` та моках портів.
- [x] Реалізовано всі 6 модулів згідно з інваріантами OLMUI (`this.$db`, порти в `src/ports/`, жодного `node:fs`/`child_process` у домені).
- [x] `pnpm --filter @nan0web/share.app test:all` (включно з `build`, `test`, `test:docs`, `test:integration`, `inspect:domain`, `knip`, `release:validate`) проходить без помилок.
