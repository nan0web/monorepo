# User Log — `@nan0web/types` v3.5.0

## Iterations & Decisions

1. **2026-12-20 — `options.stringify` & Default `toString()`:**
   - Added `FilterStringify` (`(row: any) => string`) to `FilterOptions`.
   - `row.toString()` is used by default when overridden on a class/object; `options.stringify` overrides the default.
2. **2026-12-20 — Strict Search Precedence:**
   - Mutually exclusive order for bare tokens: `options.stringify` → `options.search` → default (`row.toString()` or string fields).
   - Passing `options.search` never falls back to `row.toString()`.
3. **2026-12-20 — Arbitrary Aliases (`p`, `$`, `ctx`):**
   - Operator parser supports any non-whitespace field/alias name (`/^([^\s=!~<>]+)\s*(=|!=|~|<=|>=|<|>)\s*(.*)$/`).
4. **2026-12-20 — English-only Code & Comments:**
   - All JSDoc, inline comments, and test descriptions in `src/` and `task.spec.js` are written in English.
5. **2026-12-23 — Version Bump to 3.5.0:**
   - Updated `package.json` version from `3.4.1` to `3.5.0` before staging/commit/publish.
