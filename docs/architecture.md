# Arquitetura

Ymir sera organizado em camadas independentes, com contratos claros entre coleta, transformacao, enriquecimento, simulacao e entrega visual.

## Camadas

1. Data Ingestion
   - Consome APIs externas.
   - Preserva respostas brutas.
   - Trata autenticacao, parametros e rate limits.
   - Executa jobs idempotentes para NeoWs, CAD e Sentry.

2. Persistence
   - Persiste objetos canonicos, aproximacoes, risco e payloads brutos.
   - Usa `internal_id` como identidade interna estavel.
   - Mantem snapshots de cena versionados.

3. Normalization
   - Converte formatos heterogeneos para um modelo canonico.
   - Padroniza unidades como km, AU e km/s.
   - Resolve identificadores entre fontes.

4. Aggregation
   - Combina dados normalizados de varias APIs.
   - Enriquece objetos com risco, aproximacoes e dados orbitais.
   - Garante consistencia entre fontes.

5. Cache
   - Desacopla a Scene API das APIs externas.
   - Cacheia respostas de cena e snapshots prontos.
   - Usa TTL configuravel para reduzir latencia.

6. Orbital Engine
   - Calcula posicoes e trajetorias simuladas.
   - Suporta time-scaling para simulacao acelerada.
   - Mantem regras fisicas separadas da camada visual.

7. Simulation
   - Centraliza criacao e evolucao de `SceneState`.
   - Mantem regras temporais compartilhadas entre backend e frontend.
   - Evita duplicacao de semantica da timeline.

8. Scene Builder
   - Transforma objetos canonicos em descricoes renderizaveis.
   - Define escala, cor, tamanho e metadados visuais.
   - Evita que o frontend precise conhecer detalhes das APIs.

9. Observability
   - Expoe health checks e metricas basicas.
   - Facilita debugging do pipeline e da Scene API.

10. Frontend 3D
   - Entrega a experiencia interativa.
   - Exibe objetos, orbitas, timeline e indicadores de risco.
   - Consome dados ja preparados pelas camadas anteriores.

11. Runtime Platform
   - Coordena simulacoes por ciclo de vida.
   - Executa plugins desacoplados.
   - Permite replay, alertas, cenarios historicos e overlays educacionais.

## Fluxo Inicial

```text
NASA APIs
  -> Data Ingestion
  -> Persistence
  -> Normalization
  -> Aggregation
  -> Cache
  -> Orbital Engine
  -> Scene Builder
  -> Frontend 3D
```

## Fluxo Persistente

```text
scheduler
  -> ingestion
  -> persistence
  -> enrichment
  -> cache
  -> scene snapshots
  -> scene generation
  -> frontend
```

## Fluxo Modular

```text
Data Sources
  -> Ingestion
  -> Orbital Runtime
  -> Simulation Engine
  -> Scene Composer
  -> Visualization Runtime
```

## Diretriz

Cada camada deve poder evoluir de forma independente, com entradas e saidas documentadas antes da implementacao.
