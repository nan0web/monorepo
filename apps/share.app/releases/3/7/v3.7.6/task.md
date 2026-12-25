---
version: 3.7.6
type: patch
status: done
locale: uk
models:
  - ImageOcrPort
---

# ⚡ Реліз `v3.7.6`: Кешування скомпільованого Swift Vision OCR бінарника в `ImageOcrPort`

## 🎯 Мета

Прибрати ~68-секундну затримку при кожному виклику `visnyk transcribe` для зображень на macOS, яка виникала через інтерпретацію/компіляцію Swift-скрипта `swift -e` з нуля на кожен запуск.

## 📦 Цільові файли (`Target Files`)

1. `src/ports/ImageOcrPort.js` `[MODIFY]` — кешування скомпільованого `swiftc -O` бінарника у `~/.cache/nan0web/bin/vision-ocr-<hash>` через `_ensureMacVisionBinary()` із fallback на `swift -e`.
2. `src/ports/ImageOcrPort.spec.js` `[NEW]` — unit-тести кешування бінарника та fallback на `swift -e`.
3. `releases/3/7/v3.7.6/task.spec.js` `[NEW]` — контрактні тести релізу `v3.7.6`.

## ✅ Критерії прийомки (Definition of Done)

- [x] `ImageOcrPort._ensureMacVisionBinary()` компілює `MAC_VISION_SWIFT` один раз через `swiftc -O` і зберігає бінарник у `~/.cache/nan0web/bin/vision-ocr-<hash>`.
- [x] Повторні виклики `ImageOcrPort._runMacVision()` використовують закешований бінарник без повторної компіляції.
- [x] При збої `swiftc` передбачено fallback на `swift -e`.
- [x] Пройдено `node --test src/ports/ImageOcrPort.spec.js`, `tsc --noEmit` та `nan0inspect release --non-interactive`.
