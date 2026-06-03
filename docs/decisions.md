# Decisoes do Projeto

Este arquivo registra decisoes arquiteturais importantes, seus motivos e trade-offs.

## 2026-05-26: Foundation documental antes do codigo

Decisao:

- Criar a estrutura documental inicial antes de introduzir codigo de aplicacao.

Motivo:

- O projeto depende de integracao multi-API, normalizacao cientifica e simulacao orbital. Esses limites precisam estar claros antes da implementacao.

Trade-offs:

- Reduz velocidade aparente no curto prazo.
- Aumenta clareza, rastreabilidade e manutencao nas proximas etapas.

## 2026-06-03: Modos visuais oficiais da cena

Decisao:

- Formalizar controles de cena para `Scale`, `Background`, `Body Render`, `Regions` e `Style Preset`.
- Tratar `Blueprint` como preset oficial: background `Grid`, astros `Wireframe`, orbitas em alta visibilidade e regioes em destaque.

Motivo:

- O usuario compara a cena com o Sistema Solar real. Os modos precisam explicar quando Ymir esta priorizando legibilidade visual e quando tenta preservar proporcoes cientificas onde possivel.
- Regioes como Asteroid Belt, Kuiper Belt e Oort Cloud devem ser entidades visuais proprias, nao efeitos de fundo.

Trade-offs:

- O modo `Realistic` de escala ainda comprime regioes extremas para manter a cena navegavel.
- `Motion Mode` fica como evolucao futura para evitar misturar a refatoracao visual com regras temporais/follow mode.

## Pendentes

- Definir stack principal do backend.
- Definir biblioteca 3D do frontend.
- Especificar modelo canonico completo de NEO.
- Definir estrategia de cache e persistencia de respostas brutas.
