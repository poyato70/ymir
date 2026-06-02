# Feature Validation Report — Solar System Explorer

Data da auditoria: 2026-06-01

Escopo validado: estado atual do workspace local, incluindo mudancas nao commitadas em `apps/web`.

## Metodologia

- Leitura direta do codigo em `apps/web/src`, `apps/api/src`, `packages/domain/src` e `packages/scene-builder/src`.
- Validacao estatica:
  - `pnpm --filter @ymir/web typecheck`
  - `pnpm --filter @ymir/web lint`
  - `pnpm --filter @ymir/api build`
  - `pnpm --filter @ymir/api test`
- Validacao runtime:
  - API local iniciada em `http://127.0.0.1:3333`.
  - Frontend local validado em `http://127.0.0.1:5173`.
  - Captura visual gerada em `.tmp-ymir-validation-audit.png`.
- Resultado runtime critico:
  - `GET /api/scene?mode=realtime&showOrbits=true` respondeu `200`.
  - Latencia reportada por header: `x-ymir-latency-ms: 760`.
  - Payload retornou `objects: []`.
  - UI exibiu `0/0 objects`.

Conclusao geral: o sistema solar de referencia esta visualmente implementado, mas a camada de asteroides reais depende de dados da Scene API e, no runtime auditado, nao recebeu nenhum objeto. Isso torna algumas funcionalidades tecnicamente implementadas, mas nao verificaveis visualmente com NEOs reais no estado atual.

---

## 1. Movimento orbital

## Status

IMPLEMENTED WITH ISSUES

## Evidencias

- `apps/web/src/ui/simulation-clock.ts`
  - `SimulationClockRef`
  - `SimulationClock`
  - `toOrbitalElapsedSeconds`
  - `effectiveTimeScale`
  - `timeDirection`
  - `scaledDeltaSeconds`
- `apps/web/src/ui/SolarSystemReference.tsx`
  - `getPlanetRuntime`
  - `getMoonRuntime`
  - `getMinorBodyRuntime`
  - `getReferenceBodyPositionAtElapsedSeconds`
  - `PlanetMesh`
  - `MoonMesh`
  - `MinorBodyMesh`
- `apps/web/src/ui/AsteroidMesh.tsx`
  - `useFrame`
  - `propagateAsteroidOrbit`
  - `getOrbitalSpeed`
- `apps/web/src/store/scene-store.ts`
  - `timeDirection`
  - `setSpeedMultiplier`
  - `setTimeDirection`
- `apps/web/src/ui/TimelineControls.tsx`
  - `Play`
  - `Reverse`
  - speed buttons `1x`, `10x`, `100x`, `1,000x`

## Problemas encontrados

- O movimento dos corpos de referencia e dos asteroides agora deriva do clock global, o que reduz drift. Porem o estado `SceneState.simulationTime` do store nao e atualizado continuamente durante o play; o tempo vivo fica dentro de `clockRef`.
- `StatusBar` e `TimelineControls` leem o tempo via `clockRef`, mas outros consumidores de `sceneState.simulationTime` podem ficar defasados.
- A Scene API nao e chamada novamente por mudancas de velocidade/modo, o que melhora movimento, mas significa que dados backend temporais nao acompanham a timeline depois do primeiro load.
- O modo `realtime` fixa o tempo com `Date.now()`, enquanto `simulation` usa acumulacao em `clock.currentTimeMs`; a transicao entre modos pode causar salto perceptivel se alternada muitas vezes.

## Qualidade da implementacao

7/10

## Impacto visual

alto

## Impacto arquitetural

alto

## Recomendacoes

- Separar formalmente `SimulationClockState` do `SceneState` no dominio.
- Criar uma API clara para sincronizar timeline/clock sem exigir render React por frame.
- Adicionar testes unitarios para reverse, pause, speed ramp e troca realtime/simulation.
- Persistir `currentTimeMs` no store apenas em eventos discretos, nao por frame.

---

## 2. Asteroides visiveis

## Status

IMPLEMENTED WITH ISSUES

## Evidencias

- `apps/web/src/ui/SceneViewport.tsx`
  - Renderiza `objects.map(...)` com `AsteroidMesh`.
  - Renderiza `OrbitLine` quando `showOrbits` esta ativo.
- `apps/web/src/ui/AsteroidMesh.tsx`
  - `createAsteroidGeometry`
  - `getAsteroidRadius`
  - `formatDistanceAu`
  - `OrbitalLabel`
  - halo de selecao via `sphereGeometry`
  - anel de selecao via `ringGeometry`
- `apps/web/src/ui/asteroid-orbit.ts`
  - `createAsteroidOrbitalElements`
  - `propagateAsteroidOrbit`
  - `getAsteroidPositionAtElapsedDays`
- `apps/web/src/ui/OrbitLine.tsx`
  - `createAsteroidOrbitPoints`
  - `OrbitPathLine`
- Runtime:
  - `GET /api/scene` retornou `objects: []`.
  - Captura visual exibiu `0/0 objects`.

## Problemas encontrados

- A camada visual existe, mas nao havia asteroides renderizados durante a auditoria porque a API retornou zero objetos.
- Isso caracteriza uma falsa implementacao do ponto de vista do usuario final no estado runtime atual: a UI suporta asteroides, mas eles nao aparecem.
- A visibilidade de labels de asteroides em modo `essential` depende de selecao, risco alto ou distancia menor/igual a `0.08 AU`; asteroides de baixo risco podem existir sem label ate selecao.
- A escala usa diametro real normalizado quando disponivel, mas fallback ainda depende de `visual.radiusKm`, que vem do scene-builder e pode nao refletir diametro cientifico.

## Qualidade da implementacao

6/10

## Impacto visual

alto quando ha dados; baixo no runtime auditado

## Impacto arquitetural

medio

## Recomendacoes

- Corrigir a causa de `objects: []` na Scene API antes de considerar a feature concluida.
- Adicionar fallback visual opcional de NEOs de exemplo apenas em ambiente demo, claramente marcado como demo, se a NASA falhar.
- Exibir estado vazio especifico: "No NEO data available" em vez de parecer apenas uma cena sem asteroides.
- Criar teste E2E que falhe se `/api/scene` retornar zero objetos em ambiente com NASA token valido.

---

## 3. Labels

## Status

IMPLEMENTED WITH ISSUES

## Evidencias

- `apps/web/src/ui/OrbitalLabel.tsx`
  - Usa `Html` de `@react-three/drei`.
  - Usa `useFrame` para calcular distancia da camera.
  - Ajusta `visibility`, `opacity` e `transform` diretamente via ref.
- `apps/web/src/styles.css`
  - `.orbital-label`
  - `white-space: pre-line`, permitindo nome + distancia em asteroides.
- `apps/web/src/ui/SolarSystemReference.tsx`
  - Labels para Sol, planetas, luas, corpos menores, regioes.
- `apps/web/src/ui/AsteroidMesh.tsx`
  - Label de asteroide com nome e distancia em AU.

## Problemas encontrados

- Labels sao HTML overlay, nao texto 3D real; isso e bom para legibilidade, mas pode gerar sobreposicao visual em cenas densas.
- A ocultacao por distancia existe, mas nao ha resolucao de colisao entre labels.
- Em `labelDensity: "essential"`, muitas labels de luas, corpos menores e asteroides ficam ocultas ate selecao.
- Labels de asteroides nao foram validadas visualmente no runtime porque `objects: []`.

## Qualidade da implementacao

7/10

## Impacto visual

alto

## Impacto arquitetural

medio

## Recomendacoes

- Implementar prioridade de labels por tipo e selecao.
- Adicionar anti-overlap simples em screen space.
- Criar modo "inspect" que mostra labels temporariamente ao aproximar/hover.
- Validar labels de NEOs com dados reais assim que a API voltar a entregar objetos.

---

## 4. Selecao de objetos

## Status

IMPLEMENTED WITH ISSUES

## Evidencias

- `apps/web/src/store/scene-store.ts`
  - `selectObject`
  - `selectedObjectId`
- `apps/web/src/ui/App.tsx`
  - `handleSelectBody`
  - `handleSelectObject`
  - `focusSelection`
  - `followSelection`
  - `zoomedIn`
  - `FocusCard`
- `apps/web/src/ui/SceneViewport.tsx`
  - `CameraRig`
  - `selectedBodyId`
  - `selectedObject`
  - tracking de corpo/asteroide selecionado
- `apps/web/src/ui/SidePanel.tsx`
  - catalogo de corpos
  - catalogo de NEOs
  - bloco de detalhes para corpo ou NEO selecionado
- `apps/web/src/ui/AsteroidMesh.tsx`
  - `handleClick`
  - `selectObject(sceneObject.id)`
  - highlight/halo quando `isSelected`

## Problemas encontrados

- Selecao de corpos de referencia funciona via catalogo e mesh.
- Selecao de asteroides nao pode ser validada no runtime atual porque a API retornou `0` objetos.
- `FocusCard` existe, mas pode competir visualmente com HUD/timeline em mobile se o usuario selecionar objetos em telas pequenas.
- O painel lateral depende de `selectedObject` existir na lista filtrada; filtros podem esconder o objeto selecionado, levando a perda aparente de contexto.

## Qualidade da implementacao

7/10

## Impacto visual

alto

## Impacto arquitetural

medio

## Recomendacoes

- Manter objeto selecionado visivel mesmo se filtros mudarem, ou mostrar aviso "selected object hidden by filters".
- Adicionar teste E2E de selecao para planeta e NEO.
- Melhorar comportamento do `FocusCard` em mobile com sheet/overlay dedicado.
- Persistir estado de selecao por tipo (`body` vs `object`) no store, nao apenas no estado local de `App`.

---

## 5. Cinturao de asteroides

## Status

IMPLEMENTED

## Evidencias

- `apps/web/src/ui/SolarSystemReference.tsx`
  - `REGIONS`
  - entrada `asteroid-belt`
  - `RegionBand`
  - `ringGeometry args={[innerRadius, outerRadius, 192]}`
  - label sempre exibida para `region.id === "asteroid-belt"`
- Runtime:
  - Captura visual mostrou faixa circular/anelar e label `Asteroid Belt`.

## Problemas encontrados

- O cinturao e uma banda plana com material translucido, nao um campo granular de pequenos pontos.
- Nao ha densidade procedural nem variacao radial interna.
- Nao ha diferenca visual clara entre material do cinturao e algumas orbit lines quando visto de longe.

## Qualidade da implementacao

7/10

## Impacto visual

medio

## Impacto arquitetural

baixo

## Recomendacoes

- Adicionar uma camada leve de pontos para o cinturao, semelhante a Oort mas em disco.
- Reduzir ainda mais opacidade da banda plana se a camada granular for adicionada.
- Permitir destacar o cinturao quando selecionado pelo catalogo.

---

## 6. Saturno e aneis

## Status

IMPLEMENTED

## Evidencias

- `apps/web/src/ui/SolarSystemReference.tsx`
  - planeta `saturn` em `PLANETS`
  - luas `titan` e `enceladus`
  - `SaturnTextures`
  - `createSaturnRingAlphaMap`
  - `createSaturnTextures`
  - `ringRef`
  - `ringGeometry args={[planet.radius * 1.38, planet.radius * 2.42, 128]}`
  - material com `alphaMap`, `DoubleSide`, `transparent`
  - rotacao dos aneis em `useFrame`
- Runtime:
  - Captura visual mostrou Saturno com aneis distinguiveis.

## Problemas encontrados

- Textura dos aneis e procedural simples, nao baseada em imagem real.
- Rotacao visual dos aneis e independente, mas fisicamente decorativa.
- Saturno ainda usa material `plain`, sem textura de bandas atmosféricas.

## Qualidade da implementacao

8/10

## Impacto visual

alto

## Impacto arquitetural

baixo

## Recomendacoes

- Adicionar textura procedural simples de bandas no corpo de Saturno.
- Ajustar inclinacao dos aneis por modo de escala/camera para maior legibilidade.
- Opcional: adicionar sombra leve do anel no planeta, se nao afetar performance.

---

## 7. Luas orbitando planetas

## Status

IMPLEMENTED

## Evidencias

- `apps/web/src/ui/SolarSystemReference.tsx`
  - `MOONS`
  - `parentPlanet`
  - `getMoonRuntime`
  - `getMoonPosition`
  - `MoonMesh`
  - `OrbitPathLine` para orbitas de luas
  - `group.position.set(moonOffset.x, moonOffset.y, moonOffset.z)`
  - `PlanetMesh` renderiza `MOONS.filter((moon) => moon.parentPlanet === planet.id)`
- Arquitetura:
  - `MoonMesh` e renderizado dentro do grupo do planeta, portanto sua posicao e relativa ao planeta.

## Problemas encontrados

- A lista de luas e parcial, nao inclui todas as luas principais mencionadas anteriormente pelo usuario.
- Orbitas das luas sao simplificadas e quase circulares.
- Labels das luas aparecem apenas em `labelDensity === "all"` ou quando selecionadas.
- Nao ha inclinacao orbital propria por lua.

## Qualidade da implementacao

8/10

## Impacto visual

alto

## Impacto arquitetural

medio

## Recomendacoes

- Adicionar inclinacao e excentricidade por lua.
- Completar luas principais: Reia, Dione, Miranda, Ariel, Umbriel, Titania, Oberon, Nereida, Proteu.
- Adicionar LOD: ocultar luas muito pequenas em zoom distante.

---

## 8. Nuvem de Oort

## Status

IMPLEMENTED WITH ISSUES

## Evidencias

- `apps/web/src/ui/SolarSystemReference.tsx`
  - `REGIONS`
  - entrada `oort-cloud`
  - `OORT_PARTICLE_COUNT = 2200`
  - `createOortCloudGeometry`
  - `OortCloudShell`
  - `points`
  - `pointsMaterial`
  - `AdditiveBlending`
  - distribuicao esferica procedural com ruido radial
- Runtime:
  - Captura visual mostrou campo de particulas amplo ao redor do sistema.

## Problemas encontrados

- A Oort esta comprimida para caber na cena; isso e correto para legibilidade, mas nao representa escala astronomica real.
- Visualmente pode se confundir com o campo de estrelas (`Stars`) porque ambos sao pontos pequenos.
- Nao ha controle de densidade por distancia ou faixa interna/externa alem do ruido radial.
- A selecao via clique em `points` pode ser pouco previsivel em alguns angulos.

## Qualidade da implementacao

7/10

## Impacto visual

alto

## Impacto arquitetural

medio

## Recomendacoes

- Diferenciar Oort das estrelas por cor, distribuicao e/ou leve movimento parallax.
- Adicionar legenda contextual ao selecionar `Oort Cloud`.
- Adicionar modo de destaque para Oort, aumentando temporariamente opacidade/densidade aparente.
- Considerar shader/material custom minimo apenas se necessario; a implementacao atual e adequada para performance.

---

## Resumo consolidado

| Item | Status | Qualidade | Impacto visual | Impacto arquitetural |
|---|---|---:|---|---|
| Movimento orbital | IMPLEMENTED WITH ISSUES | 7/10 | alto | alto |
| Asteroides visiveis | IMPLEMENTED WITH ISSUES | 6/10 | alto quando ha dados; baixo no runtime auditado | medio |
| Labels | IMPLEMENTED WITH ISSUES | 7/10 | alto | medio |
| Selecao de objetos | IMPLEMENTED WITH ISSUES | 7/10 | alto | medio |
| Cinturao de asteroides | IMPLEMENTED | 7/10 | medio | baixo |
| Saturno e aneis | IMPLEMENTED | 8/10 | alto | baixo |
| Luas orbitando planetas | IMPLEMENTED | 8/10 | alto | medio |
| Nuvem de Oort | IMPLEMENTED WITH ISSUES | 7/10 | alto | medio |

## Principais riscos tecnicos

1. **Asteroides reais nao aparecem no runtime auditado.**
   A Scene API respondeu `200`, mas retornou `objects: []`. Isso bloqueia validacao visual de NEOs, labels de NEOs, selecao de NEOs e orbit lines de NEOs.

2. **Duas fontes de tempo coexistem.**
   `SceneState.simulationTime` e `SimulationClockRef.currentTimeMs` podem divergir durante play. A renderizacao usa o clock, mas alguns fluxos ainda carregam o valor do store.

3. **Sistema solar de referencia e dados backend estao desacoplados.**
   Planetas, luas, cinturao e Oort sao estaticos/procedurais no frontend. A API retorna `bodies: []`, entao esses corpos nao sao uma cena canônica vinda do backend.

4. **Labels nao possuem anti-overlap.**
   A implementacao e funcional, mas pode poluir a cena em modo `All labels`.

## Recomendacao de prioridade

1. Corrigir a Scene API para garantir NEOs reais ou fallback demo explicitamente identificado.
2. Unificar arquitetura temporal entre `SceneState` e `SimulationClock`.
3. Adicionar testes E2E para:
   - API retorna pelo menos 1 NEO em ambiente valido.
   - clique em planeta abre `FocusCard`.
   - clique em NEO abre detalhes e highlight.
   - reverse altera movimento sem snapping.
4. Adicionar camada granular para o cinturao de asteroides.
5. Melhorar diferenciacao visual entre Oort Cloud e estrelas.
