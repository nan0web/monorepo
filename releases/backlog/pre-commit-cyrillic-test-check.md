# Pre-commit check for Cyrillic text in tests

## Intent
Keep platform test descriptions and code comments in English across `packages/*` and `apps/*` to ensure consistent understanding and tooling compatibility.

## Scope
- Add a pre-commit check for staged test files (`*.test.js`, `*.spec.js`, `*.story.js`).
- Detect Cyrillic characters (`[а-яА-ЯёЁіІїЇєЄґҐ]`) in test names (`describe`, `it`, `test`) and comments.
- Support an explicit opt-out/allowlist for legitimate i18n fixture strings where Cyrillic is the data under test.

## Definition of Done
- [ ] Pre-commit script scans staged test files for Cyrillic characters.
- [ ] Explicit ignore/allowlist mechanism is documented for i18n test fixtures.
- [ ] Unit tests cover both failing (Cyrillic in `it(...)`) and passing (English / allowlisted fixture) cases.
