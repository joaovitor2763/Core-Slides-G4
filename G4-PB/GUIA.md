# Guia de uso — G4-PB

## Quando escolher esta biblioteca

Use `G4-PB/` quando o destino for uma tela ultrawide **5120 × 896** e a apresentação precisar seguir a identidade G4 Pelo Brasil. Para apresentações comuns 16:9, continue usando `templates-short-deck/` ou `templates-expanded-deck/`.

## Anatomia técnica

Cada arquivo contém:

```html
<div class="stage">
  <article class="slide">...</article>
</div>
<script>
const slide = document.querySelector('.slide');
function fit(){
  const s = Math.min(innerWidth / 5120, innerHeight / 896);
  slide.style.transform = `translate(-50%, -50%) scale(${s})`;
}
addEventListener('resize', fit); fit();
</script>
```

O canvas é definido em `style.css`:

```css
:root { --w:5120px; --h:896px; }
```

## Como customizar

1. Copie o HTML mais próximo.
2. Substitua apenas textos e imagens.
3. Preserve a imagem de background e a grade original.
4. Para fotos, mantenha `object-fit: cover` ou `contain` conforme o template.
5. Abra o arquivo diretamente ou pelo `index.html` e valide o canvas inteiro.

## Limites de conteúdo

- Títulos hero: 1–3 linhas.
- Corpo: até aproximadamente 235 caracteres por coluna nos layouts originais.
- Quotes: três linhas de destaque + autor/cargo.
- Lista executiva: três itens curtos.

## Assets

- `assets/backgrounds/`: composições territoriais e texturas do template oficial.
- `assets/patterns/`: grafismos topográficos editáveis por posicionamento CSS.
- `assets/placeholders/`: retrato e slots de foto.
- `assets/logos/`: marca e ícones sociais.

## QA obrigatório

- O slide inteiro deve aparecer centralizado, com letterbox quando a tela não tiver proporção 40:7.
- Nenhuma dimensão deve voltar a `1600 × 900`.
- O passador e o modo apresentador também devem usar `5120 × 896`.
- Não esticar o conteúdo para preencher telas 16:9; o correto é caber integralmente.
