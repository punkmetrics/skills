# Changelog

## 0.2.1 (2026-12-24)

- `punkmetrics-tracking-docs`: o texto diz que o limite de tamanho é o da ferramenta de destino, e um comentário em `check-anchors.py` avisa que o script só lê.

## 0.2.0 (2026-11-04)

Os três skills ficam agnósticos: só método, processo, arquitetura e nomenclatura, para qualquer produto e qualquer ferramenta.

- Sai tudo que era próprio do Atlas: comandos, tools do MCP, modelo de dados e exemplos. `reference/atlas.md` foi removido.
- `punkmetrics-tracking-implementation`: nova `reference/catalog-sync.md` (formato do export, perguntas sobre a ferramenta externa e cross-check) e novo script `reference/cross-check.mjs`.
- Contexto dos eventos: `org_id` e `org_kind` viram `account_id` e `account_kind`, só em produto com contas. Sem contas, o tráfego interno é marcado com `is_internal`. `workspace_id` e `product_id` saem do padrão.
- Export: no JSON do cross-check, `kind` e `significance` viram `type` e `conversion`. No CSV e no JSON, o tipo `general` vira `action`.
- Mobile: `screen_viewed` entra junto com `page_viewed`.
- Sem travessão nos textos e na saída do gerador de documentação.

## 0.1.0 (2026-10-27)

- `punkmetrics-tracking-plan`: plano de eventos, auditoria por módulo, convenções, core único de analytics, testes de varredura e revisão dos disparos.
- `punkmetrics-tracking-implementation`: implementação por fases, testes que provam a contagem e sincronização com o Atlas por MCP e CLI.
- `punkmetrics-tracking-docs`: documentação do catálogo em qualquer ferramenta, com gerador (`render-event-doc.py`) e checagem de âncoras (`check-anchors.py`).
