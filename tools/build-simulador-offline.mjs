// Gera simulador/onshore-ops-offline.html: o jogo inteiro (JS, CSS, fontes, ícone) num único arquivo HTML.
// Esse arquivo abre direto no navegador (duplo clique, WhatsApp, pendrive), sem servidor e sem internet.
// Uso: npm run build:offline
import { build } from 'esbuild';
import { readFileSync, writeFileSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', 'simulador');
const SAIDA = join(RAIZ, 'onshore-ops-offline.html');
const b64 = (arq) => readFileSync(join(RAIZ, arq)).toString('base64');

const { outputFiles } = await build({
  entryPoints: [join(RAIZ, 'js/main.js')],
  bundle: true, format: 'esm', minify: true, write: false,
  target: ['es2020'], legalComments: 'eof', charset: 'utf8',
});
// "</script" dentro do JS fecharia a tag antes da hora.
const js = outputFiles[0].text.replace(/<\/script/gi, '<\\/script');

const css = readFileSync(join(RAIZ, 'css/game.css'), 'utf8')
  .replace("url('../fonts/inter.woff2')", `url(data:font/woff2;base64,${b64('fonts/inter.woff2')})`)
  .replace("url('../fonts/jetbrains-mono.woff2')", `url(data:font/woff2;base64,${b64('fonts/jetbrains-mono.woff2')})`);
if (css.includes('../fonts/')) throw new Error('Fonte não embutida no CSS');

const icone = `data:image/png;base64,${b64('icons/icon-192.png')}`;
let html = readFileSync(join(RAIZ, 'index.html'), 'utf8')
  .replace(/\s*<link rel="manifest"[^>]*>/, '')
  .replace(/<link rel="icon"[^>]*>/, `<link rel="icon" href="${icone}" type="image/png">`)
  .replace(/<link rel="apple-touch-icon"[^>]*>/, `<link rel="apple-touch-icon" href="${icone}">`)
  .replace(/<link rel="stylesheet" href="css\/game.css">/, () => `<style>\n${css}\n</style>`)
  .replace(/<script type="module" src="js\/main.js"><\/script>/, () => `<script type="module">\n${js}\n</script>`);
if (/src="js\/|href="css\//.test(html)) throw new Error('Sobrou referência a arquivo externo');
html = html.replace('<head>', '<head>\n  <!-- Gerado por tools/build-simulador-offline.mjs — não edite à mão -->');

writeFileSync(SAIDA, html);
console.log(`OK ${SAIDA} (${(statSync(SAIDA).size / 1024 / 1024).toFixed(2)} MB)`);
