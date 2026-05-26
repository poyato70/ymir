# Ymir

Ymir e uma plataforma de observacao, analise e simulacao de asteroides proximos da Terra (NEOs), baseada em dados cientificos reais das APIs oficiais da NASA.

O projeto busca organizar dados distribuidos em fontes distintas, normaliza-los em um modelo interno consistente e transforma-los em uma experiencia 3D interativa para exploracao orbital, analise de aproximacoes e avaliacao de risco.

## Proposito

- Consultar NEOs com dados reais da NASA
- Integrar NeoWs, CAD e Sentry em um fluxo unico
- Normalizar unidades, formatos e identificadores
- Enriquecer objetos com risco, aproximacoes e elementos orbitais
- Preparar dados para simulacao orbital e visualizacao 3D

## Estrutura Inicial

```text
Ymir/
  apps/
    api/
    web/
  docs/
    architecture.md
    data-sources.md
    decisions.md
    roadmap.md
    STACK.md
  packages/
    alerts/
    cache/
    db/
    domain/
    educational/
    ingestion/
    nasa-clients/
    observability/
    orbital-engine/
    ephemeris/
    plugins/
    replay/
    runtime/
    simulation/
    scene-builder/
    shared/
    trajectory-engine/
    validation/
    visualization/
  AGENTS.md
  README.md
  .gitignore
  package.json
  pnpm-workspace.yaml
  turbo.json
```

## Documentacao

- [Arquitetura](docs/architecture.md)
- [Fontes de dados](docs/data-sources.md)
- [Stack](docs/STACK.md)
- [Decisoes do projeto](docs/decisions.md)
- [Roadmap](docs/roadmap.md)
- [Agentes do sistema](AGENTS.md)

## Comandos

```bash
pnpm lint
pnpm build
pnpm typecheck
pnpm vercel:check
```

## Deploy no Vercel

O projeto inclui `vercel.json` para publicar o frontend Vite em `apps/web/dist` e expor a API Fastify como Vercel Function em `/api/*`.

Variaveis esperadas no Vercel:

- `NASA_API_KEY`: token da NASA.
- `DATABASE_URL`: opcional, para persistencia Prisma/PostgreSQL.
- `REDIS_URL`: opcional, para cache.
- `YMIR_SCENE_CACHE_TTL_SECONDS`: opcional.

Sem `DATABASE_URL` e `REDIS_URL`, a API continua funcionando em modo sem persistencia/cache, dependendo das APIs NASA.

## Status

Etapa 5: plataforma orbital modular com runtime, plugins, cenarios historicos, alertas, replay, modo educacional, contratos multi-body e perfis de visualizacao.
