# API Spec

## GET /api/scene

Entrega a cena canonica do Ymir pronta para renderizacao pelo frontend.

### Fluxo

```text
NeoWs feed
  + CAD close approaches
  + Sentry risk summary
  -> normalizacao para NeoObject
  -> temporal scene-builder
  -> SceneResponse validada
```

### Query params

- `startDate` opcional, formato `YYYY-MM-DD`.
- `endDate` opcional, formato `YYYY-MM-DD`.
- `timeScale` opcional, numero positivo.
- `mode` opcional, `realtime` ou `simulation`.
- `time` opcional, ISO datetime usado como tempo simulado.
- `speedMultiplier` opcional, numero positivo.
- `selectedObjectId` opcional, id do objeto selecionado.
- `showOrbits` opcional, `true` ou `false`.

### Resposta 200

`SceneResponse` de `@ymir/domain`.

A resposta inclui:

- `state`: `SceneState` canonico usado pela timeline.
- `objects[].trajectory`: pontos discretizados para renderizacao de orbitas e trajetorias.

### Erros

- `502`: falha ao consultar NASA.
- `504`: timeout ao consultar NASA.
- `500`: erro interno ou resposta invalida apos processamento.

### Variaveis de ambiente

- `NASA_API_KEY`: chave da API NASA. Se ausente, o cliente usa `DEMO_KEY`.
- `YMIR_API_PORT`: porta local do servidor. Padrao: `3333`.

CAD usa `https://ssd-api.jpl.nasa.gov/cad.api` e nao exige token.
Sentry usa `https://ssd-api.jpl.nasa.gov/sentry.api` para resumo de risco e tambem nao exige token.

SBDB usa `https://ssd-api.jpl.nasa.gov/sbdb.api` para elementos orbitais do objeto selecionado e para a Simulation API.

Para rodar localmente com token, crie `.env.local` na raiz do repositorio seguindo `.env.example`, execute `pnpm --filter @ymir/api build` e depois `pnpm --filter @ymir/api start:local`.

## GET /api/simulate

Entrega ephemerides discretizadas geradas por propagacao kepleriana two-body a partir de elementos orbitais SBDB.

### Query params

- `object` opcional, busca SBDB por nome/designacao. Padrao: `Eros`.
- `startTime` opcional, ISO datetime.
- `endTime` opcional, ISO datetime.
- `stepHours` opcional, numero positivo ate `720`. Padrao: `24`.

### Resposta 200

`EphemerisResponse` de `@ymir/domain`, contendo:

- `points[].position`: coordenadas heliocentricas em AU.
- `points[].orbitalState`: anomalias, raio orbital e posicao propagada.

### Erros

- `502`: falha ao consultar SBDB, normalizar elementos ou gerar ephemeris.
