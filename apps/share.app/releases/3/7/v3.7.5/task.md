---
version: 3.7.5
type: patch
status: done
locale: uk
models:
  - AudioSplitterPort
---

# 🔧 Реліз `v3.7.5`: Сумісне визначення контейнера сегментів у `AudioSplitterPort`

## 🎯 Мета

Виправити помилку `ffmpeg extract exit 234` (`mp2 muxer supports only codec mp2 for type audio`) при нарізці аудіофайлів (зокрема експортів Signal із розширенням `.m2a` або `.m4a`, що містять потік іншого кодека на кшталт `mp3`).

## 📦 Цільові файли (`Target Files`)

1. `src/ports/AudioSplitterPort.js` `[MODIFY]` — визначення реального кодека через `probeAudioInfo()` та резолв сумісного розширення контейнера через `CODEC_EXT_MAP` і `_resolveSegmentExt()`.
2. `src/test/AudioSplitter.spec.js` `[MODIFY]` — регресійний тест для MP3-потоку у файлі `.m2a`.
3. `releases/3/7/v3.7.5/task.spec.js` `[NEW]` — контрактні тести релізу `v3.7.5`.

## ✅ Критерії прийомки (Definition of Done)

- [x] `AudioSplitterPort.split()` визначає реальний аудіокодек через `probeAudioInfo()` за один виклик `ffprobe`.
- [x] `_resolveSegmentExt(inputPath, codecName)` підбирає сумісний контейнер для `-c copy`, якщо розширення файлу не відповідає кодеку (наприклад, `.m2a` із `mp3` → `.mp3`).
- [x] `_splitFallback()` також використовує визначене сумісне розширення.
- [x] Додано контрактні тести у `task.spec.js` і регресійний тест у `AudioSplitter.spec.js`.
- [x] Пройдено `pnpm --filter @nan0web/share.app run release:spec` та `pnpm --filter @nan0web/share.app run test:all` (включно з `release:validate`).
