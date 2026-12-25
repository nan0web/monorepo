# Журнал сесії `v3.7.6`

- **[2026-12-25]** Архітектор зафіксував, що `visnyk transcribe /Users/i/env/api/releases/backlog/fix-mova-issue.png` виконується `1m 08s` через повторний запуск `swift -e`.
- **[2026-12-25]** Додано кешування скомпільованого бінарника `vision-ocr-<hash>` через `swiftc -O` у `ImageOcrPort._ensureMacVisionBinary()` та unit-тести в `src/ports/ImageOcrPort.spec.js`.
