# Animações — contrato G4 Slide Studio

Este documento é a fonte de verdade para animações editáveis no G4 Slide Editor, slides HTML do Core-Slides-G4, passadores locais, publicação self-contained e PDF.

## Princípio

A animação é **declarativa no elemento**. O HTML guarda intenção e timing; o runtime controlado executa a sequência. Não escreva keyframes ou listeners ad hoc para entradas comuns.

```html
<div
  data-g4-animation="fade-up"
  data-g4-animation-duration="600"
  data-g4-animation-delay="100"
  data-g4-animation-easing="ease-out"
  data-g4-animation-trigger="on-click"
  data-g4-animation-order="1">
  Conteúdo
</div>
```

O editor reconhece esses atributos, permite editá-los na timeline e, ao salvar, injeta o mesmo runtime usado pelo Core.

## Schema

| Campo | Valores | Default | Limite |
|---|---|---:|---:|
| `data-g4-animation` | `fade`, `fade-up`, `fade-down`, `fade-left`, `fade-right`, `zoom`, `wipe` | sem animação | — |
| `data-g4-animation-duration` | milissegundos | `600` | `100–5000` |
| `data-g4-animation-delay` | milissegundos | `0` | `0–30000` |
| `data-g4-animation-easing` | `ease-out`, `ease-in-out`, `linear`, `cubic-bezier(0.2, 0.8, 0.2, 1)` | `ease-out` | — |
| `data-g4-animation-trigger` | `after-previous`, `with-previous`, `on-click` | `after-previous` | — |
| `data-g4-animation-order` | inteiro | ordem do DOM | `1–999` |

### Semântica dos triggers

- **`after-previous`**: inicia após o fim do grupo anterior, mais o delay.
- **`with-previous`**: entra no mesmo grupo; seu delay é medido a partir do início do grupo.
- **`on-click`**: pausa antes do grupo e espera avanço do apresentador.
- O primeiro item também pode ser `on-click` quando o slide deve abrir completamente parado.

## Preservar animação existente

### Elemento que já possui `data-g4-animation-*`

Não crie outra camada de metadados e não aninhe automaticamente. Leia a configuração atual, altere apenas os campos solicitados e rode o reconciliador. Ele normaliza e renumera a sequência de forma idempotente.

### Elemento que já possui animação CSS/WAAPI própria

Não aplique o runtime G4 diretamente ao mesmo nó quando houver conflito:

- `animation` / `animation-*`: sempre usar uma camada dedicada.
- `translate`: conflita com `fade-up/down/left/right`.
- `scale`: conflita com `zoom`.
- `clip-path`: conflita com `wipe`.
- `transform` tradicional é preservado porque o runtime usa as propriedades individuais `translate` e `scale`, mas valide a composição visual.

**Não existe wrapper universal seguro**: um wrapper automático pode quebrar grid, flex, absolute positioning, background ou dimensões. Crie a separação conscientemente no template.

Exemplo — movimento nativo no filho, entrada G4 no wrapper de layout já previsto:

```html
<div class="chart-slot"
     data-g4-animation="fade-up"
     data-g4-animation-duration="550"
     data-g4-animation-order="2">
  <div class="chart-pulse-native">...</div>
</div>
```

Se o nó animado nativamente também controla o layout, refatore CSS/HTML antes de adicionar a entrada G4. O comando `--check` aponta conflitos inline; conflitos definidos em stylesheet devem ser verificados no computed style do navegador/editor.

## Reconciliação obrigatória

Depois de criar ou editar animações fora do editor:

```bash
node <CORE_SLIDES>/scripts/reconcile-animations.js --deck ./meu-deck
node <CORE_SLIDES>/scripts/reconcile-animations.js --deck ./meu-deck --check
```

Para um arquivo isolado:

```bash
node <CORE_SLIDES>/scripts/reconcile-animations.js --slide ./01-capa.html
```

O reconciliador:

1. valida e normaliza o schema;
2. preserva configurações existentes;
3. renumera `data-g4-animation-order`;
4. adiciona `data-g4-slide-next/previous` no `<html>` em decks;
5. remove runtimes duplicados;
6. injeta exatamente um CSS e um script canônicos;
7. é idempotente.

Não rode o modo de escrita sobre as bibliotecas oficiais inteiras. Copie os templates para o deck do projeto e reconcilie o deck.

## Passador e navegação

O runtime do slide consome clique/teclado nesta ordem:

1. termina uma transição ativa;
2. executa o próximo grupo;
3. depois da última animação, emite `g4-slide-advance` ou `g4-slide-back`;
4. o bridge do passador troca o iframe.

Teclas de avanço: `ArrowRight`, `ArrowDown`, `PageDown`, `Enter`, `Space`.

Teclas de volta: `ArrowLeft`, `ArrowUp`, `PageUp`, `Backspace`, `Shift+Space`.

O runtime envia `g4-animation-ready` ao pai. O passador só intercepta comandos quando o iframe confirmou que está pronto; slides sem runtime continuam usando navegação imediata.

## Thumbnails, presenter e `srcdoc`

Previews devem mostrar o estado final e nunca consumir cliques:

- Arquivo local: `slide.html?g4-render=thumbnail`.
- `srcdoc`: adicionar `data-g4-render="thumbnail"` no `<html>`.
- PDF: `data-g4-render="static"` + override final.

No modo apresentador:

- preview atual: estático;
- preview seguinte: estático;
- janela do público: animada e fonte de verdade da navegação.

## PDF

Sempre um HTML/PDF por slide. Use `scripts/prepare-pdf-slide.py`, que remove scripts e força o estado visual final de `data-g4-animation`:

```bash
python3 <CORE_SLIDES>/scripts/prepare-pdf-slide.py \
  01-capa.html /tmp/g4-pdf/01-capa.html --background dark
```

Depois renderize com Chrome headless e mescle os PDFs. Veja [EXPORT-PDF.md](EXPORT-PDF.md).

Animações CSS próprias precisam ter um estado base que também seja visualmente válido sem execução.

## Publicação self-contained

Antes do build:

```bash
node <CORE_SLIDES>/scripts/reconcile-animations.js --deck ./meu-deck
node <CORE_SLIDES>/scripts/reconcile-animations.js --deck ./meu-deck --check
python3 <CORE_SLIDES>/build-deck-inlined.py ...
```

O builder recusa slides com atributos G4 sem runtime. Cards/previews recebem HTML estático; apresentação e tela do público recebem HTML animado.

## QA mínimo

- Abrir slide direto e testar ida/volta.
- Testar primeiro item automático e primeiro item `on-click`.
- Testar ao menos um grupo `with-previous` com delays diferentes.
- Confirmar que último avanço troca de slide.
- Confirmar thumbnail e previews em estado final.
- Confirmar PDF sem elementos ocultos.
- Ativar `prefers-reduced-motion`.
- Rodar `--check` e `npm test` no Core.
- Inspecionar computed style se o elemento já tinha movimento.
