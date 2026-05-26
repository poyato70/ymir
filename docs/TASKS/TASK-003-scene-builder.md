# TASK-003: Scene Builder

## Objetivo

Transformar `NeoObject[]` em `SceneResponse`, entregando ao frontend objetos prontos para renderizacao.

## Regras

- Frontend nao calcula posicao.
- Selecionar no maximo 20 objetos.
- Ordenar por proximidade.
- Gerar posicao simplificada e deterministica.
- Gerar configuracao visual plausivel a partir de risco e diametro.

## Fora de escopo

- Calculo orbital fisicamente preciso.
- Integracao direta com APIs NASA.
- Renderizacao 3D.

## Criterios

- Output deterministico.
- Sem `any`.
- Tipagem completa.
- Testes unitarios.
