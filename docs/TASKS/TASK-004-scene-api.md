# TASK-004: Scene API

## Objetivo

Criar o endpoint canonico `GET /api/scene`, responsavel por entregar uma `SceneResponse` completa e validada.

## Requisitos

- Fastify.
- TypeScript strict.
- Zod validation.
- Integrar NeoWs.
- Normalizar dados NeoWs para `NeoObject`.
- Integrar `scene-builder`.
- Tratar erros conhecidos.

## Criterios

- Resposta tipada.
- Sem `any`.
- Latencia alvo menor que 2s para falhas/retries controlados.
- Testes sem chamada real de rede.
