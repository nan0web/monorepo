# `mlx_whisper`: явний `--output-name` без крапок у `WhisperEngine`

## Проблема

Коли в імені вхідного аудіофайлу є крапки (наприклад, `2026-12-08 21.23.14_part_000.ogg`), `mlx_whisper` обрізає не лише розширення `.ogg`, а й останній сегмент після крапки в базовому імені, зберігаючи результат як `2026-12-08 21.23.json`.

У результаті `WhisperEngine.js` (`buildFilePaths`) очікує `2026-12-08 21.23.14_part_000.json` / `...-transcript.json`, і `MediaDownloadModel` падає з помилкою `Expected transcription output not found for chunk 1`.

## Запропоноване рішення (`WhisperEngine.js`)

1. У `buildMlxArgs` передавати явний `--output-name` без крапок (наприклад, замінюючи `.` на `_` у `outputName`).
2. У `MlxWhisperBackend.run` формувати `filePaths` саме для цього `outputName`.
3. Додатково: у `MediaDownloadModel.js` (або при перевірці вихідного файлу) показувати в тексті помилки реальний список шляхів `result.filePaths`, які перевірялися.
