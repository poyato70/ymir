# UI Spec

## Etapa 2

A interface do Ymir deve tratar a cena como um sistema temporal navegavel.

## Regras

- A timeline altera apenas `SceneState`.
- O frontend nao acessa APIs NASA diretamente.
- O frontend nao calcula posicoes orbitais; ele renderiza `position` e `trajectory` recebidos da Scene API.
- Selecoes devem persistir entre atualizacoes temporais.
- Filtros devem operar sobre a cena carregada sem quebrar a selecao atual.

## Controles esperados

- Modo `realtime` ou `simulation`.
- Play/pause.
- Velocidades `1x`, `100x` e `10,000x`.
- Toggle de orbitas.
- Busca por nome.
- Filtro por risco.
- Filtro por distancia.
- Ordenacao por proximidade, risco ou nome.

## Etapa 5

A interface passa a suportar modos adicionais sem misturar regras de runtime com renderizacao:

- `Scientific mode`: mostra elementos orbitais e coordenadas.
- `Educational mode`: mostra explicacoes contextuais guiadas.
- Eventos e alertas devem vir da Scene API ou de packages de dominio, nao de calculos soltos no componente.
- Melhorias visuais devem ser performance-first e derivadas de perfis de renderizacao.
