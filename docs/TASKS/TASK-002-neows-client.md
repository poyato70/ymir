# TASK-002: NeoWs Client

## Objetivo

Implementar o cliente NeoWs no package `@ymir/nasa-clients`, com chamadas tipadas, validacao Zod e resiliencia basica de rede.

## Escopo

- Endpoint `feed`
- Endpoint `lookup`
- `fetch` nativo, com injecao opcional para testes
- Retry exponencial
- Timeout por request
- Tratamento de HTTP 429
- Validacao das respostas com Zod

## Fora de escopo

- Normalizacao para `NeoObject`
- Cache persistente
- Chamadas reais nos testes unitarios

## Criterios

- Sem `any`
- Testes unitarios
- Tipagem completa
- Parsing resiliente
- Erros explicitos para HTTP, timeout e validacao
