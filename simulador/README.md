# Onshore Operation Simulator

Simulador educacional de supervisão de operações de produção onshore (BM, BCP, BCS, GL), com missões, SMS e KPIs.
Campos e poços são fictícios; normas citadas são referência e não substituem procedimentos oficiais.

## Jogar

| Forma | Internet | Como |
|---|---|---|
| **Site (GitHub Pages)** | só no 1º acesso | Abra `https://<usuario>.github.io/utilitarios-sonda/simulador/`. Depois de aberto uma vez, o jogo fica guardado no aparelho e abre sem sinal. |
| **App instalado (PWA)** | só para instalar | No menu do jogo toque em **Instalar no aparelho** (Android/PC). No iPhone: **Compartilhar → Adicionar à Tela de Início**. |
| **Arquivo único** | nenhuma | Envie `onshore-ops-offline.html` por WhatsApp, e-mail ou pendrive e abra no navegador (Chrome recomendado). |
| **Local (desenvolvimento)** | nenhuma | `npx serve .` na raiz do repositório e abra `/simulador/`. Módulos ES não abrem via `file://`; para isso use o arquivo único. |

O progresso fica salvo no navegador de cada aparelho.

## Publicar no GitHub Pages

1. Leve o código para a branch `main`.
2. No GitHub: **Settings → Pages → Build and deployment → Deploy from a branch → `main` / `(root)` → Save**.
3. Em 1–2 minutos o jogo fica em `https://<usuario>.github.io/utilitarios-sonda/simulador/`.

## Atualizar

- Alterou arquivos do jogo? Suba `VERSAO` em `sw.js` (ex.: `onshore-ops-v3`) para os aparelhos baixarem a nova versão.
- Gere de novo o arquivo único: `npm install && npm run build:offline`.
- Testes de lógica: `npm test`.

## Expandir

Missões em `js/data/missions.js`, ferramentas em `js/data/tools.js`, falhas e equipes em `js/data/failures.js`, campos em `js/data/fields.js`.

Licenças de terceiros: Three.js (MIT, `js/vendor/THREE-LICENSE.txt`), fontes Inter e JetBrains Mono (SIL OFL 1.1, `fonts/`).
