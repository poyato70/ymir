# Ymir 0.2 - Etapa 12.1: Simplified View Modes

Data: 2026-06-06

## Status

Implementado.

## Objetivo

Reduzir a complexidade visivel do menu e transformar os controles visuais em tres modos principais:

- Normal
- Educational
- Scientific

O usuario leigo entra em um modo mais bonito e simples por padrao. Os controles tecnicos continuam disponiveis, mas ficam dentro de Advanced Settings.

## Implementacao

Arquivos alterados:

- `apps/web/src/ui/scene-style.ts`
- `apps/web/src/ui/App.tsx`
- `apps/web/src/ui/SidePanel.tsx`
- `apps/web/src/ui/SceneViewport.tsx`
- `apps/web/src/ui/SolarSystemReference.tsx`
- `apps/web/src/ui/AsteroidMesh.tsx`
- `apps/web/src/ui/FocusCard.tsx`
- `apps/web/src/ui/TimelineControls.tsx`
- `apps/web/src/styles.css`

Asset adicionado:

- `apps/web/public/assets/asteroid_1.glb`

## Modos

### Normal

- Modo padrao.
- Visual artistico e limpo.
- Background Galactic.
- Astros em modo Realistic.
- Scale Mode Readable.
- Labels essenciais.
- NEOs ocultos por padrao para reduzir poluicao visual.
- Sidebar desktop minimizada por padrao.
- Timeline Realtime/Simulation minimizada por padrao.

### Educational

- Background Galactic.
- Astros em modo Simplified.
- Scale Mode Compressed AU.
- Labels mais explicativas.
- Regioes em destaque.
- NEOs visiveis.
- Texto explica que AU significa Astronomical Unit, aproximadamente a distancia media Terra-Sol.

### Scientific

- Background Grid.
- Astros em modo Simplified.
- Scale Mode Realistic.
- Orbit visibility Scientific.
- Labels tecnicas com AU, excentricidade e periodo quando disponivel.
- NEOs visiveis.
- Distancias de NEOs usam linguagem explicita: Earth close approach distance.

## Menu

O menu principal agora prioriza:

- View Mode
- Search
- Catalog
- Selection

Foram movidos para Advanced Settings:

- Background
- Body Render
- Scale
- Labels
- Orbital Visibility
- Regions
- Risk filters
- Sort
- Earth close approach distance filter

## Regioes Cientificas

As regioes ganharam mais presenca via labels e modos:

- Asteroid Belt: disco granular entre Marte e Jupiter.
- Kuiper Belt: anel externo azulado.
- Oort Cloud: casca esferica distante e comprimida.

Labels de regiao agora mudam conforme o modo:

- Normal: nome curto.
- Educational: descricao curta.
- Scientific: faixa aproximada em AU e observacao de compressao visual.

## Asteroides

O arquivo `asteroid_1.glb` foi copiado para `apps/web/public/assets/asteroid_1.glb` e usado no render de NEOs.

As labels de NEO deixam de usar `Distance` generico e passam a usar:

- `Earth close approach distance`

## Validacao

Comandos executados:

```bash
pnpm --filter @ymir/web typecheck
pnpm --filter @ymir/web lint
pnpm --filter @ymir/web build
pnpm --filter @ymir/web test
```

Resultados:

- Typecheck: PASS
- Lint: PASS
- Build: PASS
- Test: PASS, sem saida adicional do pacote web
- Web local: `http://localhost:5173/` respondeu HTTP 200
- API local: `http://127.0.0.1:3333/health` respondeu `ok: true`

Observacao:

- A primeira tentativa de build em paralelo estourou timeout sem saida util, mas a execucao seguinte passou em 13.8s.
- A validacao visual automatizada por screenshot nao foi concluida porque `playwright` nao esta instalado no projeto, `agent-browser` nao esta no PATH e nao ha Chrome/Edge headless nos caminhos padrao do Windows desta sessao.

## Riscos e Proximos Pontos

- O GLB de asteroide tem cerca de 11 MB. Como esta em `public`, ele nao entrou no bundle JS, mas ainda deve ser monitorado no carregamento real.
- O bundle JS continua acima de 500 kB, esperado para a pilha React Three Fiber/Drei, mas pode ser otimizado depois com code splitting.
- Uma validacao visual com navegador real ainda deve ser rodada em ambiente com Playwright ou Chrome/Edge disponivel.
