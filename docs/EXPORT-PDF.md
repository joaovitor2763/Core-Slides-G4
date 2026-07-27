# Export PDF — Chrome headless, 1 slide por vez

> Processo obrigatório para PDF 16:9. Nunca mescle os slides em um único HTML antes de imprimir.

## TL;DR

```bash
CORE_SLIDES="$HOME/Documents/GitHub/Core-Slides-G4"
DECK="/caminho/do/meu-deck"
SCRATCH="/tmp/g4-slide-pdf"
OUT="$DECK/Meu-Deck.pdf"

rm -rf "$SCRATCH"
mkdir -p "$SCRATCH/html" "$SCRATCH/pdf"
cp -R "$DECK/assets" "$SCRATCH/html/assets"

for f in "$DECK"/[0-9][0-9]-*.html; do
  name=$(basename "$f")
  mode=light
  grep -q "mode-dark" "$f" && mode=dark

  python3 "$CORE_SLIDES/scripts/prepare-pdf-slide.py" \
    "$f" "$SCRATCH/html/$name" --background "$mode"

  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
    --headless --disable-gpu --no-sandbox \
    --no-pdf-header-footer --no-margins --hide-scrollbars \
    --virtual-time-budget=8000 \
    --print-to-pdf="$SCRATCH/pdf/${name%.html}.pdf" \
    "file://$SCRATCH/html/$name" > /dev/null 2>&1
done

pdf-tool merge "$SCRATCH"/pdf/[0-9][0-9]-*.pdf -o "$OUT"
```

Resultado: uma página por slide, 1600×900, paisagem 16:9.

## Por que um slide por vez

Mesclar todos os slides em um HTML reintroduz os bugs do canvas:

- `.slide` usa `position:absolute; top:50%; left:50%` no navegador;
- `@page` não escala essa composição corretamente;
- grids e colunas podem colapsar ou se sobrepor;
- scripts de fit e animações competem com a impressão.

O helper prepara cada arquivo isoladamente, e só depois os PDFs são mesclados.

## O que `prepare-pdf-slide.py` faz

1. Remove todos os scripts, incluindo fit e runtime de animações.
2. Marca o `<html>` como `data-g4-render="static"`.
3. Injeta `@page { size:1600px 900px; margin:0 }`.
4. Neutraliza posição e transform do `.slide`.
5. Força elementos `data-g4-animation` ao estado final visível:

```css
[data-g4-animation] {
  animation: none !important;
  opacity: 1 !important;
}
[data-g4-animation="fade-up"],
[data-g4-animation="fade-down"],
[data-g4-animation="fade-left"],
[data-g4-animation="fade-right"] { translate: none !important; }
[data-g4-animation="zoom"] { scale: 1 !important; }
[data-g4-animation="wipe"] { clip-path: none !important; }
```

Assim, elementos `on-click` também aparecem no PDF.

## Animações CSS próprias

O helper garante o estado final apenas do contrato `data-g4-animation-*`. Uma animação CSS/WAAPI customizada precisa ter um estado base visualmente válido sem script.

Antes do PDF:

- evite depender de `opacity:0` como estilo base;
- forneça fallback estático;
- valide o arquivo preparado no navegador;
- se necessário, crie um override específico de impressão no slide.

Veja [ANIMATIONS.md](ANIMATIONS.md) para a política de conflitos e wrappers.

## Pré-requisitos

- Google Chrome, Edge ou Chromium.
- Python 3.
- `pdf-tool` no PATH.
- Pasta `assets/` copiada ao lado dos HTMLs preparados.

## Vídeos e fontes

- Vídeos devem ter `poster`; PDF não captura movimento.
- Comprima MP4 antes de publicar:

```bash
ffmpeg -y -i original.mp4 -vf "scale=-2:480" \
  -c:v libx264 -preset slow -crf 28 -an -movflags +faststart out.mp4
```

- `--virtual-time-budget=8000` dá tempo para imagens e fontes externas carregarem.

## QA

- Número de PDFs individuais = número de slides.
- Número de páginas do PDF final = número de slides.
- Nenhum elemento animado está invisível.
- Dark slides mantêm fundo `#001A2D`; light slides usam `#F5F4F3`.
- Verificar visualmente capa, grids densos, imagens e um slide com `on-click`.
