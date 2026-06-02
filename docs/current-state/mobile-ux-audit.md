# Ymir 0.2 - Etapa 11.1 - Mobile UX Audit

Data da auditoria: 2026-06-02

Escopo: auditoria mobile da experiencia atual do Ymir, sem alteracao de codigo.

Alvo auditado: `http://localhost:5173/`

Viewports:

- `390x844`
- `414x896`
- `430x932`

Evidencias:

- Screenshots: `docs/current-state/screenshots/mobile/`
- Dados brutos: `docs/current-state/screenshots/mobile/mobile-ux-audit-raw.json`

## Resumo executivo

A cena 3D ocupa 100% do viewport mobile, mas a area util real fica instavel por causa de camadas sobrepostas: HUD, bottom sheet, timeline mobile, side panel mobile, focus card e aviso temporario. O problema principal nao e o canvas; e a competicao entre overlays.

O mobile atual funciona parcialmente, mas a UX esta ruim porque:

- controles ficam pequenos demais depois de minimizar o HUD;
- alguns botoes ficam parcialmente fora do viewport;
- a bottom sheet cobre a cena e intercepta cliques;
- controles desktop/timeline continuam montados ocultos;
- o catalogo depende de scroll e estado da sheet para ser tocavel;
- More Info fica preso em um contexto onde a sheet/HUD competem por toque.

## Metricas por viewport

Observacao: a cobertura de overlays abaixo e uma soma simples de retangulos visiveis. Quando camadas se sobrepoem, a soma pode passar de 100%, o que indica competicao entre camadas, nao area fisica unica.

| Viewport | Canvas | Overlay inicial | Overlay menu compacto | Overlay sheet expandida | Overlay apos Terra | Overlay More Info | Console errors | Network errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `390x844` | 100% | 118.2% | 140.8% | 214.1% | 219.4% | 221.6% | 0 | 1 |
| `414x896` | 100% | 114.1% | 138.5% | 206.9% | 222.6% | 220.4% | 0 | 1 |
| `430x932` | 100% | 113.6% | 137.1% | 202.8% | 221.8% | 218.7% | 0 | 1 |

WebGL: suportado nos tres viewports. WebGL2: nao reportado pelo ambiente de auditoria.

FPS aproximado em headless:

- `390x844`: 9 fps
- `414x896`: 6 fps
- `430x932`: 6 fps

Esse FPS e apenas sinal de auditoria headless, nao benchmark de producao.

## Screenshots

### 390x844

- [Inicial](screenshots/mobile/390x844-initial.png)
- [Apos Pause](screenshots/mobile/390x844-after-pause.png)
- [Apos Play](screenshots/mobile/390x844-after-play.png)
- [Menu compacto](screenshots/mobile/390x844-menu-compact.png)
- [Sheet expandida](screenshots/mobile/390x844-menu-expanded-attempt.png)
- [Apos Reverse](screenshots/mobile/390x844-after-reverse.png)
- [Terra selecionada](screenshots/mobile/390x844-earth-selected.png)
- [More Info tentativa](screenshots/mobile/390x844-more-info.png)
- [Saturno tentativa](screenshots/mobile/390x844-saturn-selected.png)

### 414x896

- [Inicial](screenshots/mobile/414x896-initial.png)
- [Apos Pause](screenshots/mobile/414x896-after-pause.png)
- [Apos Play](screenshots/mobile/414x896-after-play.png)
- [Menu compacto](screenshots/mobile/414x896-menu-compact.png)
- [Sheet expandida](screenshots/mobile/414x896-menu-expanded-attempt.png)
- [Apos Reverse](screenshots/mobile/414x896-after-reverse.png)
- [Terra selecionada](screenshots/mobile/414x896-earth-selected.png)
- [More Info tentativa](screenshots/mobile/414x896-more-info.png)
- [Saturno tentativa](screenshots/mobile/414x896-saturn-selected.png)

### 430x932

- [Inicial](screenshots/mobile/430x932-initial.png)
- [Apos Pause](screenshots/mobile/430x932-after-pause.png)
- [Apos Play](screenshots/mobile/430x932-after-play.png)
- [Menu compacto](screenshots/mobile/430x932-menu-compact.png)
- [Sheet expandida](screenshots/mobile/430x932-menu-expanded-attempt.png)
- [Apos Reverse](screenshots/mobile/430x932-after-reverse.png)
- [Terra selecionada](screenshots/mobile/430x932-earth-selected.png)
- [More Info tentativa](screenshots/mobile/430x932-more-info.png)
- [Saturno tentativa](screenshots/mobile/430x932-saturn-selected.png)

## Achados por area

### 1. Area util da cena 3D

Severidade: Alta

Problema:

O canvas ocupa 100% do viewport, mas a area realmente interativa e constantemente reduzida por overlays. No estado inicial ha HUD e aviso de simulacao. Ao abrir menu ou foco, a bottom sheet e o focus card passam a dominar o viewport.

Evidencia:

- Overlay inicial acima de 113% nos tres viewports por soma de camadas.
- Overlay com sheet expandida acima de 202%.
- Overlay apos selecao/More Info acima de 218%.

Arquivos envolvidos:

- `apps/web/src/ui/App.tsx`: `mobile-hud`, `side-panel-shell`, `mobile-sheet-backdrop`, `mobile-advanced-controls`.
- `apps/web/src/styles.css`: regras mobile de `.mobile-hud`, `.side-panel-shell`, `.focus-card`, `.timeline-panel`.
- `apps/web/src/ui/SceneViewport.tsx`: canvas ocupa a cena inteira corretamente.

Causa provavel:

A arquitetura mobile usa o canvas full-screen, mas nao reserva uma zona clara para controles. Em vez disso, camadas absolutas/fixas se acumulam sobre a cena.

Recomendacao:

Definir explicitamente tres estados mobile:

- cena limpa;
- controles rapidos;
- painel/modal de detalhes.

Cada estado deve ter uma unica camada principal de interacao, com os demais overlays desativados ou com `pointer-events: none`.

### 2. HUD mobile

Severidade: Alta

Problema:

O HUD e visivel, mas os botoes ficam pequenos e podem sair parcialmente do viewport apos mudancas de estado.

Evidencia:

- `390x844`: HUD inicial com botoes de `32px` de altura; apos interacao, botao `100x` medido em `64x26`, posicao `y=830`, bottom `856`, fora do viewport `844`.
- `414x896`: botao `100x` medido em `69x26`, posicao `y=882`, bottom `908`, fora do viewport `896`.
- `430x932`: botao `100x` medido em `72x26`, posicao `y=918`, bottom `944`, fora do viewport `932`.
- Play/Pause funciona inicialmente, mas controles ficam instaveis depois que sheet/focus entram.

Arquivos envolvidos:

- `apps/web/src/ui/App.tsx`: botoes `.mobile-hud-button`, `.mobile-hud-pill`.
- `apps/web/src/styles.css`: `.mobile-hud`, `.mobile-hud.minimized`, `.mobile-hud-button`, media queries em `max-width: 560px`.

Causa provavel:

O estado minimizado do HUD usa `transform: translateY(...) scale(...)`, empurrando os botoes para a borda inferior sem considerar safe area nem tamanho minimo de toque.

Recomendacao:

Manter botoes com alvo minimo de 44px de altura no estado interativo. Se o HUD estiver minimizado, ele deve virar um unico chip/handle, nao uma versao reduzida dos mesmos quatro botoes.

### 3. Painel lateral / menu

Severidade: Critica

Problema:

O menu mobile funciona como bottom sheet, mas ainda carrega muita estrutura de sidebar desktop. Em varios momentos ele intercepta cliques ou deixa controles montados sem visibilidade real.

Evidencia:

- A sheet expandida leva cobertura de overlays a mais de 200%.
- Playwright encontrou elementos de timeline desktop com retangulo `0x0`, invisiveis, mas ainda com `pointer-events: auto`.
- Em runs anteriores da auditoria visual, a sheet expandida interceptou clique no HUD `Pause`.
- Catalogo e filtros aparecem dentro de uma area que exige scroll interno e estado correto da sheet.

Arquivos envolvidos:

- `apps/web/src/ui/App.tsx`: estados `hidden`, `compact`, `expanded`, `mobileSheetClassNames`.
- `apps/web/src/ui/SidePanel.tsx`: sidebar inteira reaproveitada no mobile.
- `apps/web/src/styles.css`: `.side-panel-shell`, `.side-panel-shell.compact`, `.side-panel-shell.expanded`, `.side-panel`, `.mobile-sheet-backdrop`.

Causa provavel:

O mesmo `SidePanel` desktop e reutilizado dentro de uma bottom sheet. Isso cria densidade alta demais e mistura filtros, catalogo, selecao, modos, background e timeline em um unico scroll.

Recomendacao:

Criar uma composicao mobile propria:

- bottom nav ou action bar para controles primarios;
- sheet curta para timeline;
- sheet separada para catalogo;
- details modal separado para foco/More Info.

### 4. More Info

Severidade: Alta

Problema:

More Info e legivel no desktop, mas no mobile disputa espaco com sheet/HUD. O botao `More info` ficou visivel em algumas medicoes, mas o clique falhou por timeout, sugerindo interceptacao ou instabilidade de camada.

Evidencia:

- `390x844`: More Info medido em `336x30`, posicao `y=674`, clique falhou.
- `414x896`: More Info medido em `360x30`, posicao `y=767`, clique falhou.
- `430x932`: More Info medido em `376x30`, posicao `y=803`, clique falhou.
- `Focus close` nao teve candidato visivel apos a tentativa.

Arquivos envolvidos:

- `apps/web/src/ui/FocusCard.tsx`: render do card e botao More Info.
- `apps/web/src/styles.css`: `.focus-card`, `.focus-card.expanded`, regras mobile em `max-width: 860px` e `max-width: 560px`.

Causa provavel:

O focus card e a bottom sheet estao competindo pelo mesmo eixo vertical. O card tenta ser um painel flutuante, enquanto a sheet ocupa a parte inferior; em telas pequenas isso cria uma zona de toque ambigua.

Recomendacao:

No mobile, transformar More Info em modal/sheet dedicado de tela quase cheia, com header fixo e botao fechar sempre visivel. Ao abrir More Info, ocultar HUD e fechar/pausar a bottom sheet de catalogo.

### 5. Timeline / controles de tempo

Severidade: Alta

Problema:

Play/Pause funciona no HUD inicial. Reverse funciona quando a sheet esta expandida. Velocidades e slider nao ficam consistentemente tocaveis.

Evidencia:

- `HUD Pause`: sucesso nos tres viewports.
- `HUD Play`: sucesso nos tres viewports.
- `Timeline Reverse`: sucesso nos tres viewports.
- `Timeline 100x`: falhou nos tres viewports; o primeiro alvo encontrado foi o `100x` do HUD parcialmente fora do viewport/minimizado.
- `Timeline slider`: sem candidato visivel nos tres viewports.

Arquivos envolvidos:

- `apps/web/src/ui/TimelineControls.tsx`: controles temporais duplicados entre desktop e mobile.
- `apps/web/src/ui/App.tsx`: HUD mobile e timeline mobile.
- `apps/web/src/styles.css`: `.timeline-panel`, `.mobile-timeline-panel`, `.mobile-advanced-controls`, `.mobile-hud`.

Causa provavel:

Ha duplicacao de controles com textos iguais (`100x`, `Pause`, `Simulation`) em HUD, timeline desktop oculta e timeline mobile. Em automacao e potencialmente em acessibilidade, o primeiro alvo pode nao ser o controle desejado.

Recomendacao:

Separar nomes acessiveis por contexto ou usar controles unicos no mobile. Exemplo:

- `Mobile play/pause`
- `Mobile speed`
- `Mobile timeline slider`

Tambem garantir que controles ocultos usem `display: none` e nao recebam foco/evento.

### 6. Camadas e z-index

Severidade: Critica

Problema:

Ha muitas camadas acima do canvas: HUD, backdrop, sheet, timeline, focus card, notice. Algumas ficam invisiveis ou parcialmente fora do viewport, mas ainda interferem na ordem de eventos.

Evidencia:

- `.mobile-sheet-backdrop.open` fica sobre a cena.
- `.side-panel-shell.expanded` cobre grande parte da tela.
- `.mobile-hud.minimized` continua com botoes individuais, mas parcialmente fora da area util.
- Controles ocultos com retangulo `0x0` reportam `pointer-events: auto`.

Arquivos envolvidos:

- `apps/web/src/styles.css`: z-index e position de `.mobile-hud`, `.side-panel-shell`, `.mobile-sheet-backdrop`, `.focus-card`, `.timeline-panel`.
- `apps/web/src/ui/App.tsx`: renderiza todas essas camadas no mesmo nivel da `scene-stage`.

Causa provavel:

Ausencia de um gerenciador de estado de overlay. As camadas sao renderizadas simultaneamente e cada uma decide seu proprio comportamento via CSS.

Recomendacao:

Introduzir uma regra de exclusao mutua para overlays mobile:

- `scene`
- `quickControls`
- `timelineSheet`
- `catalogSheet`
- `detailsSheet`

Somente a camada ativa deve receber eventos.

### 7. Catalogo e filtros

Severidade: Alta

Problema:

O catalogo e tocavel somente quando o painel esta no estado correto e apos scroll. A navegacao nao e confortavel porque filtros, modos, escala, labels, orbital visibility, background e catalogo disputam a mesma coluna.

Evidencia:

- `Catalog Earth`: sucesso nos tres viewports apos scroll programatico.
- `Catalog Saturn`: falhou nos tres viewports na sequencia da auditoria.
- O catalogo fica abaixo de muitos controles antes da lista de corpos.

Arquivos envolvidos:

- `apps/web/src/ui/SidePanel.tsx`: filtros e catalogo no mesmo painel.
- `apps/web/src/styles.css`: `.side-panel`, `.catalog-list`, `.filter-block`, `.catalog-tabs`.

Causa provavel:

O catalogo mobile herda a densidade do painel desktop. Isso aumenta scroll, reduz previsibilidade e faz selecao depender demais da posicao atual da sheet.

Recomendacao:

Separar catalogo de filtros avancados:

- aba mobile `Objects` com busca curta e lista;
- filtros avancados em tela secundaria;
- chips de tipo mais compactos;
- corpo selecionado sempre com acao clara de abrir detalhes.

## Componentes mais envolvidos

- `apps/web/src/ui/App.tsx`
  - Estado da bottom sheet, HUD, backdrop, timeline mobile, renderizacao do painel.
- `apps/web/src/ui/SidePanel.tsx`
  - Painel desktop reutilizado no mobile, filtros e catalogo.
- `apps/web/src/ui/TimelineControls.tsx`
  - Controles duplicados e nomes acessiveis repetidos.
- `apps/web/src/ui/FocusCard.tsx`
  - Card flutuante de detalhes e More Info.
- `apps/web/src/styles.css`
  - Media queries mobile, z-index, transforms, overflow e tamanho dos botoes.

## Priorizacao recomendada para 0.2

1. Corrigir arquitetura de overlays mobile.
   Severidade: Critica.

2. Redesenhar HUD mobile com alvo minimo de toque e safe area real.
   Severidade: Alta.

3. Separar catalogo, timeline e detalhes em superficies distintas.
   Severidade: Alta.

4. Remover/interditar eventos de controles ocultos.
   Severidade: Alta.

5. Tornar More Info um sheet/modal mobile dedicado.
   Severidade: Alta.

6. Reduzir filtros visiveis por padrao no mobile.
   Severidade: Media.

## Conclusao

A experiencia mobile atual nao deve ser ajustada apenas com pequenos tweaks de CSS. O problema e estrutural: ha uma interface desktop condensada dentro de uma bottom sheet e varias camadas competindo por toque.

Para a versao 0.2, a base recomendada e refatorar a UX mobile em superficies exclusivas e orientadas por tarefa:

- ver a cena;
- controlar o tempo;
- escolher objeto;
- ler detalhes.

Isso deve acontecer antes de adicionar novas features mobile.
