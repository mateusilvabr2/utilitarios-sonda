# PetroSign

Assinatura rápida de documentos (PDF ou foto), 100% no aparelho — nada é enviado a servidor. PWA offline, mesma hospedagem do app principal (`/petrosign/`).

**Fluxo:** Dados (nome, função, matrícula) → Rubrica (lousa + melhoria do traço) → Documento (arrastar/redimensionar) → Pronto (baixar/compartilhar).

- `js/signature.js` — motor da rubrica (limpeza, reamostragem, suavização, largura por velocidade). Sem DOM, testado em `tests/petrosign.test.mjs`.
- `js/geom.js` — converte a posição na tela para coordenadas do PDF (inclui páginas rotacionadas).
- `js/carimbo.js` — monta a imagem final (rubrica + nome/função/matrícula/data/SHA-256 do original).
- `vendor/` — `pdf.js` (leitura/prévia) e `pdf-lib` (escrita), copiados do npm para funcionar offline. Licenças incluídas.
- `sw.js` — cache offline e `share_target` (receber PDF/foto pelo "Compartilhar" do celular). **Ao mudar qualquer arquivo, aumente `VERSAO`.**

Validade: é assinatura eletrônica **simples**. Não substitui ICP-Brasil/gov.br quando a lei ou o contrato exigirem.
