# Tambadanga Promos — site

Site estático do Tambadanga Promos, feito para hospedar no **Cloudflare Pages**
(projeto `tambadanga` → `tambadanga.pages.dev`), com deploy automático a cada
push no GitHub. Sem build: HTML/CSS/JS puro, dados embutidos nas páginas.

## Estrutura

| Arquivo | O que é |
|---|---|
| `index.html` | Landing com links para as páginas e canais |
| `promo-bot.html` | Promo Bot: cole um link ML/Shopee/Amazon e veja cupons + menor preço do canal |
| `historico.html` | Histórico de preços: ofertas já postadas e cupons (expirados riscados) |
| `_redirects` | Rotas curtas do Cloudflare Pages |

## Rotas

- `/bot` → Promo Bot
- `/historico` → Histórico de preços
- `/telegram` → https://t.me/tambadangapromos
- `/whats` → canal do WhatsApp

## Deploy

1. Subir este repositório no GitHub.
2. No Cloudflare Pages, criar projeto conectado ao repo (framework: nenhum,
   build command: vazio, output directory: `/`).
3. Push na branch principal = deploy automático.

Quando o domínio `tambadanga.com.br` for registrado, basta apontá-lo para o
mesmo projeto Pages (Custom domains) — as rotas continuam iguais.

## Atualização dos dados

`promo-bot.html` e `historico.html` são gerados com ofertas/cupons embutidos.
Para atualizar, regerar os arquivos e commitar; o Pages republica sozinho.
