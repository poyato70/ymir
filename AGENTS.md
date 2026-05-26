# AGENTS — Arquitetura de Agentes do Projeto Ymir

Este documento define os agentes responsáveis por cada parte do sistema, permitindo que o Codex opere de forma modular, previsível e escalável.

---

## Princípios de operação

- Preferir mudanças pequenas e incrementais
- Formalizar requisitos antes de implementar grandes blocos
- Evitar acoplamento entre ingestão, normalização, agregação e visualização
- Preservar dados brutos antes de transformar dados
- Documentar decisões relevantes em `docs/decisions.md`
- Validar dependências externas antes de instalar ou adotar

## 1. Data Ingestion Agent

Responsável por:

- consumir APIs da NASA (NeoWs, CAD, Sentry)
- tratar autenticação e rate limits
- armazenar respostas brutas

Entradas:

- URLs das APIs
- parâmetros de consulta

Saídas:

- JSON bruto padronizado

---

## 2. Normalization Agent

Responsável por:

- converter dados heterogêneos em um modelo interno único
- padronizar unidades (km, AU, km/s)
- resolver identificadores (SPK-ID, des, neo_reference_id)

Saída:

- modelo canônico:

```json
{
  "id": null,
  "name": null,
  "diameter": null,
  "velocity": null,
  "distance": null,
  "close_approach": null,
  "risk": null,
  "orbital_elements": null
}
```

---

## 3. Aggregation Agent

Responsável por:

- combinar dados de múltiplas APIs
- enriquecer objetos com risco e aproximações
- garantir consistência

---

## 4. Orbital Engine Agent

Responsável por:

- cálculos orbitais
- posição 3D
- trajetória simulada
- time-scaling

---

## 5. Scene Builder Agent

Responsável por:

- transformar dados em objetos prontos para renderização
- aplicar escalas, cores, tamanhos e metadados visuais

---

## 6. Frontend Delivery Agent

Responsável por:

- expor dados via API interna
- entregar cenas prontas para o frontend 3D

---

## 7. Future Agents (placeholder)

- Scout Agent
- VR/AR Agent
- Historical Simulation Agent

---

## Estrutura documental relacionada

- `README.md`: visão geral do projeto
- `docs/architecture.md`: camadas e fluxo do sistema
- `docs/data-sources.md`: APIs previstas e responsabilidades de integração
- `docs/roadmap.md`: evolução incremental do projeto
- `docs/decisions.md`: decisões arquiteturais e trade-offs
