# Release v3.5.3 — Table `widths` & `modelFromArgv` Valueless String Flag

## Scope
- `TableModel.widths` (`static widths = { default: [] }`)
- `table({ widths })` forwarding `widths` to `Logger.table(..., { aligns, widths })`
- `modelFromArgv()` treating valueless `--<string-opt>` before another flag as `'true'` instead of consuming the next flag
