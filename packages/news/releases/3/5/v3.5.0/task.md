# Release v3.5.0: Semantic Matrix Router & Audit Log (`@nan0web/news`)

## Objective
Розширити `@nan0web/news` від фільтрації за ключовим словом до повноцінного без-LLM семантичного роутера новин на ембедингах (використовуючи `EmbeddingProviderModel` з `@nan0web/ai` та `@nan0web/db`).

## Scope & Architecture
1. **Ментальна матриця у Markdown (`matrix/{ban,in}/**/*.md`):**
   - `MatrixNodeModel` (`Model-as-Schema`, `help` англійською): `path`, `polarity` (`exclude` | `include`), `threshold` (нормалізований $u \in [0, 1]$), `weight`, `enabled`, `prototypes[]`.
   - `MatrixLoader`: завантаження дерева `.md` файлів через `@nan0web/db` (без процедурного `node:fs`), парсинг YAML frontmatter та абзаців-прототипів, кешування векторів за `hash(content) + provider.id`.
   - Стартові вузли матриці: `ban/gambling.md`, `in/{war,politics,finance,society,culture}.md` (+ підвузли `in/it/local-ai.md`, `europe`, `usa`, `corruption`, `fantasies`).
2. **Multi-Vector Чанкінг та Мультиплікативний Скоринг:**
   - Розбиття новини (`NewsArticle.blocks`) на `title` (0), `lead` (1), `body_chunks` (2..N).
   - `ban/*`: спрацьовує по максимуму серед усіх блоків ($\max_k u_k \ge u_{\text{ban}}$).
   - `in/*`: мультиплікативна формула з контрастним підсиленням ($\gamma = 1.5$, $\varepsilon = 0.01$):
     $$U_{\text{in}}(N, C) = \left( \max(u_{\text{title}}, \varepsilon)^{0.35} \cdot \max(u_{\text{lead}}, \varepsilon)^{0.45} \cdot \max(u_{\text{best\_chunk}}, \varepsilon)^{0.20} \right)^{\gamma}$$
3. **Просторово-часова дедуплікація (`dedupWindowHours: 72`):**
   - Порівняння композитного вектора `(title + lead)` лише серед новин за останні 72 години у `@nan0web/db`.
4. **Аудит-лог рішень (`SemanticRoutingLogModel`):**
   - Фіксація в `@nan0web/db`: `itemId`, `providerId`, `decision` (`accepted` | `rejected_ban` | `rejected_low_score` | `deduplicated`), `matchedNode`, `matchedBlockIndex`, `rawScore`, `normalizedScore`, `thresholdUsed`, `topCandidates`, `duplicateOfItemId`, `createdAt`.

## Definition of Done (TDD First)
- [x] Написано контрактні та сценарні тести на In-Memory `@nan0web/db` (Red -> Green): парсинг `.md` матриці, `ban/*` перехоплення в останньому блоці, мультиплікативний скоринг, `72h` вікно дедуплікації, запис у `SemanticRoutingLogModel`.
- [x] Реалізовано `MatrixNodeModel`, `MatrixLoader`, `SemanticRouter`, `SemanticRoutingLogModel`.
- [x] Пройдено `pnpm --filter @nan0web/news run test:all` та `nan0inspect`.
