# G4-PB — templates ultrawide

Biblioteca HTML da identidade **G4 Pelo Brasil**, convertida do template oficial em Google Slides/PPTX.

## Especificação

- Canvas fixo: **5120 × 896** (`40:7`)
- Escala automática para qualquer viewport via `fit()`
- Passador baseado no `templates-expanded-deck`
- Fontes: Libre Baskerville, Manrope e Montserrat
- Paleta: navy `#031A26`, blue `#0B70A9`, gold `#B9915B`, paper `#F5F4F3`
- Assets locais em `assets/`

> Esta coleção é ultrawide. Não copie regras de dimensão 1600 × 900 das bibliotecas Órbita para estes arquivos.

## Uso

```bash
open G4-PB/index.html
```

O `index.html` oferece galeria, filtros, modo apresentação e modo apresentador. Cada slide também pode ser aberto isoladamente e será dimensionado para caber na tela.

## Catálogo

| # | Arquivo | Uso |
|---|---|---|
| 01 | `01-capa-g4-pelo-brasil.html` | Capa institucional G4 Pelo Brasil |
| 02 | `02-mentor-hero.html` | Perfil de mentor/palestrante |
| 03 | `03-quote-dark.html` | Citação editorial dark |
| 04 | `04-conteudo-territorio-dark.html` | Título + duas colunas dark |
| 05 | `05-divisor-mapa-split.html` | Divisor territorial |
| 06 | `06-capa-titulo.html` | Capa ou título de aula |
| 07 | `07-galeria-dupla.html` | Duas imagens lado a lado |
| 08 | `08-imagem-texto.html` | Imagem + título + descrição |
| 09 | `09-conteudo-institucional-dark.html` | Conteúdo institucional dark |
| 10 | `10-quote-territorio-light.html` | Citação territorial light |
| 11 | `11-lista-executiva-dark.html` | Contexto + três itens executivos |
| 12 | `12-conteudo-territorio-light.html` | Conteúdo territorial light |
| 13 | `13-quote-conteudo-split.html` | Quote + duas colunas |
| 14 | `14-encerramento-g4-pelo-brasil.html` | Encerramento institucional |

## Regras

1. Preserve o canvas `5120 × 896` e o cálculo `innerWidth/5120`, `innerHeight/896`.
2. Troque copy e imagens sem alterar as posições-base antes de validar.
3. Use os backgrounds regionais da própria pasta; não misture assets de outras identidades.
4. Valide um slide por vez no navegador real.
5. Mantenha a proporção original ao exportar ou publicar.
