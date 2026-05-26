# Stack

Este documento deve ser lido pelo Codex antes de mudancas estruturais no projeto.

## Gerenciador e workspace

- Package manager: pnpm
- Workspace: `pnpm-workspace.yaml`
- Orquestracao: Turborepo

## Linguagem

- TypeScript em modo strict
- Modulos ESM
- Saida compilada em `dist/`

## Qualidade

- ESLint com configuracao flat
- Prettier para formatacao
- Zod para schemas de validacao do dominio
- Prisma para persistencia PostgreSQL
- Redis para cache operacional
- Vitest para testes unitarios
- Scripts globais via Turborepo:
  - `pnpm lint`
  - `pnpm build`
  - `pnpm test`
  - `pnpm typecheck`
  - `pnpm dev`

## Estrutura

```text
apps/
  api/
  web/
packages/
  domain/
  shared/
  nasa-clients/
  scene-builder/
  trajectory-engine/
  orbital-engine/
  ephemeris/
  validation/
  simulation/
  db/
  cache/
  ingestion/
  observability/
  runtime/
  plugins/
  alerts/
  replay/
  educational/
  visualization/
```

## Diretriz atual

Integracoes NASA devem ficar em `packages/nasa-clients`, usando `fetch` nativo, schemas Zod, timeout, retry e testes unitarios sem chamadas reais de rede.

Transformacoes para visualizacao devem ficar em `packages/scene-builder`. O frontend deve receber `SceneResponse` pronto para renderizacao, sem calcular posicao, ordenacao ou configuracao visual.

`apps/api` usa Fastify para expor endpoints canonicos. O endpoint `GET /api/scene` integra NeoWs, normalizacao local e `scene-builder`, validando a resposta final com schema Zod do dominio.

`apps/web` usa Vite, React, React Three Fiber, Drei e Zustand. O frontend consome apenas a Scene API; ele nao acessa NASA nem calcula orbitas.

Etapa 3 adiciona infraestrutura persistente opcional para desenvolvimento local: PostgreSQL e Redis sobem via `infra/docker-compose.yml`; `packages/db` concentra Prisma e migrations; `packages/cache` encapsula Redis; `packages/ingestion` executa jobs idempotentes de ingestao NASA; `packages/observability` concentra metricas e health checks leves.

Etapa 5 adiciona packages modulares para runtime, plugins, alertas, replay, modo educacional e perfis de visualizacao. Esses packages devem permanecer desacoplados de fetch direto e renderizacao.
