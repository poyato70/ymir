# Roadmap

## Checkpoint 0: Foundation documental

- Estrutura inicial do repositorio
- README organizado
- AGENTS.md com responsabilidades dos agentes
- Documentos base em `docs/`

## Checkpoint 1: Bootstrap do monorepo

- Workspace pnpm
- Turborepo configurado
- TypeScript strict
- ESLint e Prettier
- Apps e packages iniciais

## Checkpoint 2: Package domain

- Package `@ymir/domain`
- Contrato do modelo canonico de NEO
- Contratos de cena e vetores
- Schemas Zod
- Barrel exports

## Checkpoint 3: Cliente NeoWs

- Cliente `createNeowsClient`
- Endpoint `feed`
- Endpoint `lookup`
- Retry exponencial
- Timeout
- Tratamento de HTTP 429
- Validacao Zod
- Testes unitarios sem rede real

## Checkpoint 4: Scene Builder

- Factory de `SceneObject`
- Factory de `SceneResponse`
- Ordenacao por proximidade
- Limite de 20 objetos
- Posicao simplificada deterministica
- Configuracao visual por risco e diametro
- Testes unitarios

## Checkpoint 5: Scene API

- Servidor Fastify
- Endpoint `GET /api/scene`
- Integracao NeoWs
- Normalizacao NeoWs para `NeoObject`
- Integracao `scene-builder`
- Validacao de `SceneResponse`
- Tratamento de erros NASA e timeout

## Checkpoint 6: Frontend 3D

- App React com Vite
- Canvas React Three Fiber
- Drei `OrbitControls`
- Estado de selecao com Zustand
- Consumo de `GET /api/scene`
- Painel lateral de detalhes
- Selecao por clique na cena e na lista

## Checkpoint 7: Especificacao de dados

- Mapa de campos por API
- Regras de unidade e conversao
- Politica de preservacao de dados brutos

## Checkpoint 8: Ingestao

- Cliente para NeoWs
- Cliente para CAD
- Cliente para Sentry
- Tratamento de falhas, rate limits e respostas parciais

## Checkpoint 9: Normalizacao e agregacao

- Conversao para modelo canonico
- Resolucao de identificadores
- Enriquecimento com risco e aproximacoes
- Testes de consistencia

## Checkpoint 10: Motor orbital

- Representacao orbital inicial
- Calculo de posicao 3D
- Time-scaling
- Dados prontos para trajetorias

## Checkpoint 11: Visualizacao 3D

- Cena inicial navegavel
- Asteroides, orbitas e timeline
- Indicadores visuais de risco
- Controles de simulacao

## Etapa 2: Simulacao temporal

- `SceneState` canonico em `@ymir/domain`
- Regras puras de estado temporal em `@ymir/simulation`
- Cliente CAD em `@ymir/nasa-clients`
- Cliente Sentry inicial em `@ymir/nasa-clients`
- Trajetorias simplificadas em `@ymir/trajectory-engine`
- Scene API com `mode`, `time`, `speedMultiplier`, `showOrbits` e enriquecimento de risco
- Frontend com timeline, orbitas, filtros e selecao persistente
