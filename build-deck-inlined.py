#!/usr/bin/env python3
"""
build-deck-inlined.py — Constrói um deck HTML único pronto pra publicar no g4os-pages.

Uso:
    python3 build-deck-inlined.py --slides ./templates --assets ./assets --out deck-inlined.html --title "Meu Deck" --index ./examples/index.html

O que faz:
1. Carrega o `style.css` (inlinado no parent + em cada slide)
2. Carrega cada slide `[0-9][0-9]-*.html`
3. Inline as imagens como data URI (PNG, JPG, SVG)
4. Inline vídeos como data URI (MP4)
5. Inline o `style.css` em cada slide também (srcdoc não herda)
6. Constrói o array `slides = [{file, html}]` no `index.html`
7. Monta os `<script type="application/json" id="slide-NN">` no `<head>`
8. Reescreve a lógica JS pra usar `getElementById` + `JSON.parse` (em vez de `iframe src`)

Saída: `deck-inlined.html` pronto pra `mcp__g4os-pages__publish_page(html=...)`
"""

import argparse
import base64
import json
import os
import re
import subprocess
import sys


ANIMATION_ATTRIBUTE = re.compile(r"\bdata-g4-animation\s*=", re.I)
ANIMATION_RUNTIME_ATTRIBUTE = re.compile(r"\bdata-g4-animation-runtime\s*=", re.I)


def load_b64(path: str) -> str:
    """Carrega arquivo e retorna base64 string (sem prefixo data:)."""
    with open(path, "rb") as f:
        return base64.b64encode(f.read()).decode()


def mime_for(path: str) -> str:
    ext = path.split(".")[-1].lower()
    return {
        "svg": "image/svg+xml",
        "png": "image/png",
        "jpg": "image/jpeg",
        "jpeg": "image/jpeg",
        "gif": "image/gif",
        "webp": "image/webp",
        "mp4": "video/mp4",
    }.get(ext, "application/octet-stream")


def is_embedded_asset(path: str) -> bool:
    return path.lower().endswith((
        ".png", ".jpg", ".jpeg", ".svg", ".gif", ".webp", ".mp4"
    ))


def inline_assets(html: str, slides_dir: str, assets_dir: str) -> str:
    """Substitui <img src="assets/X"> por data URI inline."""

    def sub(match):
        attr = match.group(1)  # "src" ou "poster"
        path = match.group(2)
        # Resolve caminho relativo ao slide
        if path.startswith("assets/"):
            full = os.path.join(slides_dir, path)
        elif path.startswith("/"):
            full = os.path.join(slides_dir, path.lstrip("/"))
        else:
            full = os.path.join(slides_dir, path)

        if not os.path.exists(full):
            # Tenta no assets_dir
            full2 = os.path.join(assets_dir, os.path.basename(path))
            if os.path.exists(full2):
                full = full2
            else:
                return match.group(0)  # mantém original

        if not is_embedded_asset(path):
            return match.group(0)

        mime = mime_for(path)
        b64 = load_b64(full)
        return f'{attr}="data:{mime};base64,{b64}"'

    # src e poster
    html = re.sub(r'(src)="([^"]+)"', sub, html)
    html = re.sub(r'(poster)="([^"]+)"', sub, html)
    return html


def inline_style(html: str, style_css: str) -> str:
    """Inline o style.css em cada slide (srcdoc não herda CSS do parent)."""
    if 'href="style.css"' in html:
        return html.replace(
            '<link rel="stylesheet" href="style.css" />',
            f'<style>\n{style_css}\n</style>'
        )
    # Insere no <head> se não tiver
    return re.sub(
        r'(<head[^>]*>)',
        r'\1\n<style>\n' + style_css + '\n</style>',
        html, count=1
    )


def deck_has_animations(slides_dir: str) -> bool:
    for name in os.listdir(slides_dir):
        if name.endswith(".html") and re.match(r"^\d{2,3}[-_. ]", name):
            with open(os.path.join(slides_dir, name)) as file:
                if ANIMATION_ATTRIBUTE.search(file.read()):
                    return True
    return False


def validate_animation_contract(slides_dir: str) -> None:
    if not deck_has_animations(slides_dir):
        return
    reconciler = os.path.join(os.path.dirname(os.path.abspath(__file__)), "scripts", "reconcile-animations.js")
    result = subprocess.run(["node", reconciler, "--deck", slides_dir, "--check"], text=True)
    if result.returncode:
        print("ERRO: deck animado não está reconciliado. Rode o reconciliador sem --check e tente novamente.", file=sys.stderr)
        sys.exit(result.returncode)


def build_slides_data(slides_dir: str, assets_dir: str, style_css: str) -> list:
    """Carrega cada slide, inlina assets e CSS."""
    data = []
    for name in sorted(os.listdir(slides_dir)):
        if not (name.startswith(tuple(f"{i:02d}" for i in range(100))) and name.endswith(".html")):
            continue
        path = os.path.join(slides_dir, name)
        with open(path) as f:
            html = f.read()
        if ANIMATION_ATTRIBUTE.search(html) and not ANIMATION_RUNTIME_ATTRIBUTE.search(html):
            print(
                f"ERRO: {name} tem animações declarativas sem runtime. "
                f"Rode: node scripts/reconcile-animations.js --deck {slides_dir}",
                file=sys.stderr,
            )
            sys.exit(1)
        html = inline_assets(html, slides_dir, assets_dir)
        html = inline_style(html, style_css)
        data.append((name, html))
    return data


def build_deck(slides: list, style_css: str, index_template: str, title: str) -> str:
    """Constrói o deck-inlined.html com thumbnails estáticas e apresentação animada."""

    deck = index_template.replace(
        '<link rel="stylesheet" href="style.css" />',
        f'<style>\n{style_css}\n</style>'
    )

    new_slides_js = """const slides = [];
for (let i = 1; i <= __N__; i++) {
  const el = document.getElementById('slide-' + String(i).padStart(2, '0'));
  if (el) {
    try { slides.push(JSON.parse(el.textContent)); }
    catch(e) { console.error('Slide ' + i + ' parse error', e); }
  }
}
function g4StaticSlideHtml(html){
  return String(html).replace(/<html\\b/i, '<html data-g4-render="thumbnail"');
}""".replace("__N__", str(len(slides)))

    start_marker = "const slides = ["
    end_marker = "];"
    start_idx = deck.find(start_marker)
    end_idx = deck.find(end_marker, start_idx) + len(end_marker)
    if start_idx < 0 or end_idx <= start_idx:
        print("ERRO: array slides não encontrado no template", file=sys.stderr)
        sys.exit(1)
    deck = deck[:start_idx] + new_slides_js + deck[end_idx:]

    script_blocks = []
    for i, (name, html) in enumerate(slides, 1):
        label = re.sub(r'^\d+[-_. ]*', '', name, flags=re.I)
        label = re.sub(r'\.html$', '', label, flags=re.I).replace('-', ' ').replace('_', ' ').strip()
        payload = json.dumps({"file": name, "name": label, "n": i, "html": html}, ensure_ascii=False)
        payload = re.sub(r"</script", r"<\\/script", payload, flags=re.I)
        script_blocks.append(f'<script type="application/json" id="slide-{i:02d}">{payload}</script>')
    slides_data = "\n".join(script_blocks)
    deck = deck.replace("</head>", f"\n<!-- Slides inlined -->\n{slides_data}\n</head>", 1)

    # Cards e previews nunca executam a sequência: recebem um marcador estático no srcdoc.
    deck = re.sub(
        r"ifr\.src\s*=\s*(?:g4ThumbnailUrl\(s\.file\)|s\.file);",
        "ifr.setAttribute('srcdoc', g4StaticSlideHtml(s.html));",
        deck
    )
    if '<iframe src="${s.file}" scrolling="no"></iframe>' in deck:
        deck = deck.replace(
            '<iframe src="${s.file}" scrolling="no"></iframe>',
            '<iframe scrolling="no"></iframe>'
        )
        deck = deck.replace(
            "    grid.appendChild(a);",
            "    const g4CardFrame = a.querySelector('iframe');\n"
            "    g4CardFrame.setAttribute('srcdoc', g4StaticSlideHtml(s.html));\n"
            "    grid.appendChild(a);",
            1
        )

    # Apresentação principal continua animada; o runtime conversa com o bridge do passador.
    deck = re.sub(
        r"frame\.src\s*=\s*slides\[idx\]\.file;",
        "frame.setAttribute('srcdoc', slides[idx].html);",
        deck
    )

    # Presenter: previews estáticas, tela do público animada.
    deck = re.sub(
        r"presenterCurrentFrame\.src\s*=\s*(?:g4ThumbnailUrl\()?slides\[idx\]\.file\)?;",
        "presenterCurrentFrame.setAttribute('srcdoc', g4StaticSlideHtml(slides[idx].html));",
        deck
    )
    deck = re.sub(
        r"presenterNextFrame\.src\s*=\s*(?:g4ThumbnailUrl\()?slides\[next\]\.file\)?;",
        "presenterNextFrame.setAttribute('srcdoc', g4StaticSlideHtml(slides[next].html));",
        deck
    )
    deck = re.sub(
        r"audienceFrame\.src\s*=\s*slideUrl\(idx\);",
        "audienceFrame.setAttribute('srcdoc', slides[idx].html);",
        deck
    )

    # Evita que src='' carregue o próprio deck dentro do iframe no arquivo self-contained.
    deck = deck.replace("frame.src=''", "frame.removeAttribute('srcdoc')")
    deck = deck.replace("presenterCurrentFrame.src = ''", "presenterCurrentFrame.removeAttribute('srcdoc')")
    deck = deck.replace("presenterNextFrame.src = ''", "presenterNextFrame.removeAttribute('srcdoc')")

    # Compatibilidade com o passador legacy.
    deck = deck.replace("frame.src = slides[idx].file;", "frame.setAttribute('srcdoc', slides[idx].html);")
    deck = deck.replace("frame.src=''", "frame.removeAttribute('srcdoc')")

    old_fit = """  function fitPresent(){
    const s = Math.min(window.innerWidth / 1600, window.innerHeight / 900);
    frame.style.transform = `scale(${s})`;
  }"""
    new_fit = """  function fitPresent(){
    const s = Math.min(window.innerWidth / 1600, window.innerHeight / 900);
    frame.style.position = 'absolute'; frame.style.top = '50%'; frame.style.left = '50%';
    frame.style.transform = `translate(-50%, -50%) scale(${s})`;
  }"""
    deck = deck.replace(old_fit, new_fit)
    deck = re.sub(r"<title>[^<]+</title>", f"<title>{title}</title>", deck, count=1)

    unresolved = []
    for pattern in [r"ifr\.src\s*=\s*s\.file", r"src=[\"']\$\{s\.file\}", r"frame\.src\s*=\s*slides\[idx\]", r"audienceFrame\.src\s*=\s*slideUrl"]:
        if re.search(pattern, deck): unresolved.append(pattern)
    if unresolved:
        print(f"ERRO: passador contém referências externas não convertidas: {unresolved}", file=sys.stderr)
        sys.exit(1)
    return deck


def main():
    ap = argparse.ArgumentParser(description="Build deck-inlined.html")
    ap.add_argument("--slides", default="./templates", help="Pasta com os slides [0-9][0-9]-*.html")
    ap.add_argument("--assets", default="./assets", help="Pasta com assets base")
    ap.add_argument("--index", default="./examples/index.html", help="Template do passador (index.html)")
    ap.add_argument("--style", default=None, help="Caminho do style.css (default: <slides>/style.css)")
    ap.add_argument("--out", default="deck-inlined.html", help="Arquivo de saída")
    ap.add_argument("--title", default="G4 Slides", help="Título do deck")
    args = ap.parse_args()

    style_path = args.style or os.path.join(args.slides, "style.css")
    if not os.path.exists(style_path):
        print(f"ERRO: style.css não encontrado em {style_path}", file=sys.stderr)
        sys.exit(1)
    with open(style_path) as f:
        style_css = f.read()
    with open(args.index) as f:
        index_template = f.read()

    validate_animation_contract(args.slides)
    print(f"Carregando slides de {args.slides}...")
    slides = build_slides_data(args.slides, args.assets, style_css)
    print(f"  {len(slides)} slides carregados")

    print(f"Inlinando assets de {args.assets}...")
    print(f"Buildando deck com título '{args.title}'...")
    deck = build_deck(slides, style_css, index_template, args.title)

    with open(args.out, "w") as f:
        f.write(deck)
    size_mb = os.path.getsize(args.out) / 1024 / 1024
    print(f"OK: {args.out} ({size_mb:.1f}MB)")


if __name__ == "__main__":
    main()
