# id-primo — Lucro 2X | G4 + Grupo Primo sobre a base Órbita

Clone das três coleções (`templates-short-deck`, `templates-expanded-deck`, `deck-frameworks`) com a identidade visual do **Lucro 2X**, extraída do PPTX oficial anexado e do arquivo Figma fornecido.

- **Fontes**: Montserrat ExtraBold/Italic nos displays, Libre Baskerville em quotes e microcopy editorial, Manrope no corpo/números/labels e IBM Plex Mono somente em eixos, códigos, IDs e períodos.
- **Escala e componentes**: `lede` 21px, body 18px, small 14px, eyebrow 13px e label/chip 12–13px. Displays podem passar de 92px quando a geometria Primo pedir, mas precisam ser documentados e validados sem overflow. Pills só para estado, seleção, duração ou nó estrutural; capas não levam eyebrow nem metadados visíveis.
- **Paleta**: fundo quase preto `#0A101C`, branco `#FFFFFF`, paper `#F5F4F3`, bronze `#BC9164`, gold G4 `#B9915B` e azul de apoio `#2E71A0`.
- **Dark**: fundo oficial quase preto com textura discreta e contornos topográficos predominantemente azuis.
- **Motivo gráfico**: linhas topográficas extraídas do template. A regra geral é background/overlay exclusivamente azul. Somente `01-capa`, `02-divisor` e `03-mentor` podem receber foco dourado orgânico; nesses casos a cor é aplicada sobre o mesmo campo topográfico de tela inteira, sem recortes ou costuras. Nos demais slides, bronze/gold ficam restritos a texto, dados e componentes.
- **Logo**: lockup oficial `assets/g4-primo-logo.png` (G4 & Grupo Primo), preferencialmente dentro de moldura pill.
- **Tratamento de imagem**: recortes podem usar `.primo-image-fade`; destaques de título usam `.primo-gradient`.
- **Cache-bust**: todos os HTML usam `style.css?v=20260811-fonts-labels`.

## Estrutura e uso

| Coleção | Conteúdo | Entrada |
|---|---|---|
| `templates-short-deck/` | 52 layouts essenciais | [`templates-short-deck/index.html`](templates-short-deck/index.html) |
| `templates-expanded-deck/` | 109 layouts completos | [`templates-expanded-deck/index.html`](templates-expanded-deck/index.html) |
| `deck-frameworks/` | 18 frameworks visuais | [`deck-frameworks/index.html`](deck-frameworks/index.html) |

Abra [`backgrounds.html`](backgrounds.html) para consultar os backgrounds. Ao criar um deck, copie HTML, `style.css` e `assets/` da mesma coleção dentro de `id-primo/`. A estrutura segue o `id-next`, mas a skin, os logos e os motivos são próprios do Lucro 2X.

## Manutenção

Esta pasta é uma variante visual, não uma quarta biblioteca de layouts. Quando um template canônico mudar, replique a mudança estrutural e preserve os tokens, logos, backgrounds e overrides Primo. Valide pelo respectivo `index.html` e mantenha os paths relativos.
