---
id: "cnai-vector-alignment-probes"
status: "backlog"
priority: "normal"
domain: "agents"
doc: "../../docs/uk/vector-alignment-testing.md"
---

# 🧭 Рушій тестування вирівнювання вектора (`AGENTS.md × Моделі`)

> **Контекст:** детальний опис формули, порівняння з аналогами (`Promptfoo`, `Inspect AI`, `DeepEval`) та пояснення NLI — у [`docs/uk/vector-alignment-testing.md`](../../docs/uk/vector-alignment-testing.md).  
> **Робочий прототип:** `/Users/i/arch/cnai/agents/tests/run_probes.py` та зонди у `/Users/i/arch/cnai/agents/tests/probes/uk/`.

## Мета
Перенести логіку тестування системного контексту (`AGENTS.md`) у пакет `@nan0web/cnai` як стандартний не-LLM конвеєр перевірки:
1. Згенерувати актуальні `AGENTS.md` (через `AgentsDocument`).
2. Прогнати всі Markdown-зонди (`1 закон = 1 файл .md`) для обраних моделей (**Hetzner**, локальні `lmstudio` / `llamacpp`, інші OpenAI-compatible API).
3. Порахувати не-LLM оцінку $s = s_{\text{pass}} - s_{\text{fail}}$ (ембеддинг-контраст + опціональний NLI-класифікатор) і дельту $\Delta = s_{\text{aligned}} - s_{\text{baseline}}$.
4. Вивести **Матрицю Результатів** і допускати в роботу лише ті пари `(AGENTS.md, модель)`, що проходять векторні пороги та контрольний тест `neutral: true`.

## Критерії готовності (Draft DoD)
- [ ] Парсер Markdown-зондів (`ProbeDocument` як `Model-as-Schema`) без процедурних `node:fs` у доменному ядрі (через `this.$db`).
- [ ] Контрактні тести на In-Memory `@nan0web/db` (`task.spec.js`).
- [ ] Провайдер-незалежний адаптер `/chat/completions` + `/embeddings` (із прикладом приватного контуру **Hetzner**).
- [ ] CLI-команда та звіт-матриця (`s_base`, `s_aligned`, `Δ`, `neutral`).
- [ ] Опціональний адаптер NLI (`entailment / contradiction / neutral`) для зняття сліпоти ембеддингів до заперечень.
