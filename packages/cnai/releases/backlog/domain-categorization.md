---
title: "Категоризація packages/cnai/src/domain/ за фракталом 7^7"
status: backlog
locale: uk
priority: low
---

# Задача: Розкласти `packages/cnai/src/domain/` по категоріях ($K \le 7$)

## Контекст
Зараз у `packages/cnai/src/domain/` знаходиться **76 файлів** на одному рівні, що порушує фрактальний інваріант $K \le 7$ сутностей на рівні декомпозиції.

## Запропонована структура (6 категорій + `index.js` = 7 сутностей)

```text
packages/cnai/src/domain/
├── core/      (AI, AiFallback, AiModelScoring, AiProviderFactory, AiStrategy, Architecture, ChatSession, Limits, ModelInfo, ModelProvider, ModelsModel, Pricing, TestAI, TopProvider, Usage, WhisperEngine)
├── index/     (Embedder, EmbeddingProviderModel, FractalIndexer, IndexCacheModel, MarkdownIndexer, MarkdownLinkChecker, Projection, VectorDB)
├── agents/    (AGENTS.md.js, AgentOrchestrator, CnaiRefactorAgent, CnaiSearchAgent, SkillManifest, SysBuildAgent, WorkflowSync, process/)
├── intents/   (CheckIntent, GetSourceIntent, ListIndexIntent, RefsIntent, SearchSourcesIntent, ShowIndexIntent, TaskIntent)
├── apps/      (AiAppModel, BatchTaskModel, IndexWorkspaceApp, InstallApp, PipelineApp, StoreApp, SyncWorkspaceApp, UpdateApp, WorkspaceInspectorModel)
├── utils/     (BoundaryParser, EditorDetector, VaultContext, batch, discovery, glob, projectFilter)
└── index.js   (єдиний barrel re-export для зворотної сумісності публічного API)
```

## План дій
1. Окремий рефакторинг (не змішувати з фічами).
2. Перемістити файли разом з їхніми `*.test.js` та `*.story.js`.
3. Оновити відносні імпорти всередині `src/`, `bin/`, `releases/`, `package.json` (`exports`) та `src/domain/index.js`.
4. Переконатися, що `pnpm --filter @nan0web/cnai run test:all` та `inspect` зелені.
