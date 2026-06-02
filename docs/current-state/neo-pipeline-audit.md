# NEO Pipeline Audit — Scene API

Data da investigacao: 2026-06-01

Problema investigado:

```json
{
  "objects": []
}
```

Endpoint observado:

```text
GET /api/scene
```

## Resumo executivo

A causa raiz localizada e um timeout interno agressivo na Scene API:

```ts
const FEED_TIMEOUT_MS = 750;
```

Arquivo:

```text
apps/api/src/scene-route.ts
```

Durante a investigacao, uma chamada direta a NeoWs para a mesma janela temporal retornou dados reais:

```json
{
  "status": "ok",
  "ms": 1501,
  "element_count": 34
}
```

Porem a Scene API cancela a etapa NeoWs apos cerca de `750ms`. Quando isso acontece, o erro e convertido em `feed = null`, a normalizacao recebe zero objetos e o restante do pipeline funciona corretamente, mas com entrada vazia.

Conclusao:

```text
NeoWs nao esta retornando vazio.
Scene Builder nao esta descartando os objetos.
Filtros nao estao removendo os objetos.
A perda ocorre na Scene API, na etapa NeoWs feed, por timeout guard local.
```

## Evidencia runtime principal

Trecho dos logs estruturados adicionados:

```json
{
  "tag": "[SCENE_API]",
  "event": "request_received",
  "feedParams": {
    "startDate": "2026-06-01"
  },
  "limits": {
    "feedTimeoutMs": 750,
    "maxSceneObjects": 10,
    "maxTrajectoryPoints": 100
  }
}
```

```json
{
  "tag": "[NASA]",
  "event": "neows_feed_failed",
  "reason": "timeout guard exceeded 750ms"
}
```

```json
{
  "tag": "[NASA]",
  "event": "neows_feed_result",
  "durationMs": 762,
  "elementCount": null,
  "rawObjectCount": 0,
  "returnedFeed": false
}
```

```json
{
  "tag": "[NASA]",
  "event": "neows_normalized",
  "rawObjectCount": 0,
  "normalizedObjectCount": 0,
  "missingCloseApproaches": 0
}
```

```json
{
  "tag": "[FILTERS]",
  "event": "scene_api_limits_applied",
  "inputObjectCount": 0,
  "outputObjectCount": 0,
  "discardedByMaxObjects": 0
}
```

```json
{
  "tag": "[SCENE_BUILDER]",
  "event": "build_completed",
  "inputNeoCount": 0,
  "sceneObjectCount": 0,
  "discardedByBuilder": 0
}
```

```json
{
  "tag": "[SCENE_API]",
  "event": "response_serialized",
  "objectsReturned": 0
}
```

## Pipeline por etapa

| Etapa | Arquivos envolvidos | Recebidos | Descartados | Saida | Motivo |
|---|---|---:|---:|---:|---|
| NeoWs client direto | `packages/nasa-clients/src/neows/client.ts`, `packages/nasa-clients/src/http.ts` | 34 | 0 | 34 | Chamada direta a NASA retornou `element_count: 34` em aproximadamente `1501ms`. |
| Scene API timeout guard | `apps/api/src/scene-route.ts` | desconhecido | desconhecido | 0 | `withTimeout(..., FEED_TIMEOUT_MS = 750)` cancela antes da resposta da NASA. |
| Normalizacao NeoWs | `apps/api/src/normalize-neows.ts` | 0 | 0 | 0 | Recebe `feed = null`, entao executa `feed === null ? [] : normalizeNeowsFeed(feed)`. |
| Enriquecimento CAD/Sentry | `apps/api/src/scene-route.ts`, `apps/api/src/normalize-cad.ts`, `apps/api/src/normalize-sentry.ts` | 0 NEOs | 0 | 0 | CAD e Sentry tambem bateram timeout (`250ms`), mas nao sao a causa primaria; eles apenas enriquecem NEOs ja existentes. |
| Filtros/limites da Scene API | `apps/api/src/scene-route.ts` | 0 | 0 | 0 | `.slice(0, MAX_SCENE_OBJECTS)` nao descarta nada porque a entrada ja esta vazia. |
| SBDB enrichment | `apps/api/src/scene-route.ts`, `apps/api/src/normalize-sbdb.ts` | 0 | 0 | 0 | Sem `selectedObjectId` e sem NEOs de entrada. |
| Scene Builder | `packages/scene-builder/src/index.ts` | 0 | 0 | 0 | `buildSceneResponse` recebeu `[]`; nao ha descarte no builder. |
| Serializacao final | `apps/api/src/scene-route.ts`, `packages/domain/src/schemas/scene.ts` | 0 | 0 | 0 | `sceneResponseSchema.parse(...)` preserva `objects: []`. |

## 1. NeoWs client

## Status

Funcional, mas abortado pela Scene API antes de completar.

## Arquivos envolvidos

- `packages/nasa-clients/src/neows/client.ts`
- `packages/nasa-clients/src/neows/schemas.ts`
- `packages/nasa-clients/src/http.ts`
- `apps/api/src/scene-route.ts`

## Quantidades

- Chamada direta NASA:
  - recebidos: 34
  - descartados: 0
  - duracao: aproximadamente `1501ms`
- Chamada via Scene API:
  - recebidos: 0
  - descartados: desconhecido
  - duracao ate timeout: aproximadamente `762ms`

## Motivo do descarte

Nao e descarte por schema nem por resposta vazia. E cancelamento por timeout local:

```ts
const FEED_TIMEOUT_MS = 750;
```

```ts
const feed = await withTimeout(
  options.neowsClient.feed(feedParams),
  FEED_TIMEOUT_MS,
  "NeoWs feed"
).catch(...)
```

Quando o timeout ocorre, a rota faz:

```ts
return null;
```

## Observacao

O `NeowsClient` tem timeout proprio default de `10_000ms`, mas a Scene API envolve a chamada com um timeout menor de `750ms`, que vence primeiro.

## 2. Normalizacao de dados

## Status

Nao e a causa raiz.

## Arquivos envolvidos

- `apps/api/src/normalize-neows.ts`

## Funcoes envolvidas

- `normalizeNeowsFeed`
- `normalizeNeowsObject`
- `normalizeCloseApproach`
- `normalizeDiameter`
- `normalizeRiskLevel`

## Quantidades

- recebidos: 0
- descartados: 0
- saida: 0

## Motivo

A normalizacao recebeu entrada vazia porque a Scene API transformou timeout NeoWs em `feed = null`.

Codigo relevante:

```ts
const normalizedNeoObjects = feed === null ? [] : normalizeNeowsFeed(feed);
```

Nao foram encontrados filtros dentro da normalizacao que removam NEOs inteiros. Mesmo NEOs sem `closeApproach` seriam mantidos com campos nulos.

## 3. Scene Builder

## Status

Nao e a causa raiz.

## Arquivos envolvidos

- `packages/scene-builder/src/index.ts`

## Funcoes envolvidas

- `buildSceneResponse`
- `sortByProximity`
- `toSceneObject`
- `createSimplifiedPosition`
- `createVisualConfig`

## Quantidades

- recebidos: 0
- descartados: 0
- saida: 0

## Motivo

O builder recebeu `neoObjects = []`.

Se recebesse objetos, o unico descarte esperado seria por limite:

```ts
.slice(0, maxObjects)
```

No runtime auditado, esse limite nao descartou nada porque a entrada ja estava vazia.

## 4. Scene API

## Status

Causa raiz localizada aqui.

## Arquivos envolvidos

- `apps/api/src/scene-route.ts`
- `apps/api/src/app.ts`
- `apps/api/src/server.ts`

## Funcoes envolvidas

- `registerSceneRoute`
- `withTimeout`
- `normalizeNeowsFeed`
- `mergeCadCloseApproaches`
- `mergeSentryRisk`
- `enrichSelectedWithSbdb`
- `buildSceneResponse`

## Quantidades

- NeoWs via rota:
  - recebidos: 0
  - descartados: desconhecido
  - saida para normalizacao: 0
- Normalizados:
  - recebidos: 0
  - saida: 0
- Scene Builder:
  - recebidos: 0
  - saida: 0
- Serializacao:
  - `objectsReturned: 0`

## Motivo

Timeout guard local de `750ms` expira antes da chamada NeoWs completar.

O erro e tratado como warn e a rota continua com cena vazia:

```ts
request.log.warn({ error }, "NeoWs feed failed");
return null;
```

Depois:

```ts
const normalizedNeoObjects = feed === null ? [] : normalizeNeowsFeed(feed);
```

## 5. Filtros aplicados

## Status

Nao sao a causa raiz.

## Arquivos envolvidos

- `apps/api/src/scene-route.ts`
- `packages/scene-builder/src/index.ts`
- `apps/web/src/store/scene-store.ts`

## Filtros/limites encontrados

### Scene API

```ts
const MAX_SCENE_OBJECTS = 10;
```

```ts
).slice(0, MAX_SCENE_OBJECTS);
```

### Scene Builder

```ts
const DEFAULT_MAX_OBJECTS = 20;
```

```ts
.slice(0, maxObjects)
```

### Frontend store

- busca por nome
- filtro por risco
- filtro por distancia
- ordenacao

Arquivo:

```text
apps/web/src/store/scene-store.ts
```

## Quantidades runtime

- entrada dos filtros server-side: 0
- descartados por `MAX_SCENE_OBJECTS`: 0
- saida: 0

## Motivo

Filtros nao removem objetos no runtime atual porque nao ha objetos antes deles.

## 6. Transformacao para SceneObject

## Status

Nao executada com dados reais no runtime auditado.

## Arquivos envolvidos

- `packages/scene-builder/src/index.ts`

## Funcoes envolvidas

- `toSceneObject`
- `createSimplifiedPosition`
- `createVisualConfig`

## Quantidades

- recebidos: 0
- transformados: 0
- descartados: 0

## Motivo

`toSceneObject` nao recebeu NEOs porque `buildSceneResponse` recebeu array vazio.

## 7. Serializacao final

## Status

Nao e a causa raiz.

## Arquivos envolvidos

- `apps/api/src/scene-route.ts`
- `packages/domain/src/schemas/scene.ts`

## Funcoes envolvidas

- `sceneResponseSchema.parse`
- `createEducationalOverlays`
- `detectSceneEvents`

## Quantidades

- objetos recebidos da cena: 0
- objetos retornados ao cliente: 0
- eventos: 0
- overlays: 1

## Motivo

Serializacao preserva corretamente o array vazio recebido do builder.

## Logs estruturados adicionados

Foram adicionados logs com tags:

- `[NASA]`
- `[SCENE_BUILDER]`
- `[FILTERS]`
- `[SCENE_API]`

Arquivo alterado:

```text
apps/api/src/scene-route.ts
```

Eventos adicionados:

- `[SCENE_API] request_received`
- `[SCENE_API] response_from_memory_cache`
- `[SCENE_API] response_from_redis_cache`
- `[SCENE_API] response_from_snapshot`
- `[NASA] neows_feed_failed`
- `[NASA] neows_feed_result`
- `[NASA] neows_normalized`
- `[FILTERS] scene_api_limits_applied`
- `[SCENE_API] enrichment_result`
- `[SCENE_BUILDER] build_started`
- `[SCENE_BUILDER] build_completed`
- `[SCENE_API] response_serialized`
- `[SCENE_API] response_from_stale_memory_cache`
- `[SCENE_API] empty_fallback_response`

## Causa raiz

```text
FEED_TIMEOUT_MS = 750ms e menor que o tempo real observado da NeoWs API.
```

A chamada direta a NASA retornou 34 objetos em aproximadamente 1501ms. A Scene API abortou a chamada NeoWs em aproximadamente 762ms. Como a rota trata falha NeoWs como `feed = null`, o pipeline continua com zero objetos e retorna HTTP 200.

## Correcao minima proposta

Nao implementada nesta auditoria.

Proposta:

1. Aumentar `FEED_TIMEOUT_MS` de `750ms` para um valor acima do tempo real observado.

Sugestao inicial:

```ts
const FEED_TIMEOUT_MS = 2_500;
```

2. Manter CAD/Sentry com timeout curto, porque sao enriquecimentos opcionais.

3. Diferenciar resposta vazia real de timeout:

```text
NeoWs timeout -> usar cache stale ou retornar erro observavel
NeoWs sucesso com element_count 0 -> retornar objects []
```

4. Adicionar header ou campo diagnostico interno em logs quando `objects: []` vier de timeout.

5. Opcional: se a meta de latencia `< 1s` for obrigatoria, usar cache/snapshot como fonte primaria e mover NeoWs para ingestao assíncrona. A chamada direta a NASA ja ultrapassou 1s nesta auditoria.

## Validacoes executadas

```bash
pnpm --filter @ymir/api build
pnpm --filter @ymir/api test
```

Resultado:

```text
API build passou.
API tests passaram: 7 tests.
```

## Conclusao final

`objects[]` esta vazio porque a Scene API perde os NEOs antes da normalizacao. A perda ocorre na chamada NeoWs envolvida por `withTimeout` de `750ms`. NeoWs respondeu com dados quando chamada diretamente, mas em tempo maior que o limite local.

O Scene Builder, os filtros, a transformacao para `SceneObject` e a serializacao final nao sao responsaveis pelo array vazio no runtime auditado.
