// Converte a posição escolhida na tela (fração da página como ela é exibida, já girada)
// para o retângulo de desenho do pdf-lib (origem embaixo à esquerda, página sem rotação).
export function retanguloNaPagina({ box, rot = 0, xf, yf, wf, aspecto }) {
  const r = ((Math.round(rot / 90) * 90) % 360 + 360) % 360;
  const girada = r === 90 || r === 270;
  const Wd = girada ? box.height : box.width;   // largura exibida
  const Hd = girada ? box.width : box.height;   // altura exibida
  const W = wf * Wd;
  const H = W / aspecto;                        // aspecto = largura/altura da imagem
  const X = xf * Wd;
  const Y = yf * Hd;
  let x, y;
  if (r === 0) { x = X; y = Hd - Y - H; }
  else if (r === 90) { x = Y + H; y = X; }
  else if (r === 180) { x = Wd - X; y = Hd - (Y + H); }
  else { x = box.width - (Y + H); y = box.height - X; } // 270
  return { x: x + box.x, y: y + box.y, width: W, height: H, rotate: r };
}

/** Mantém a imagem inteira dentro da página (frações). */
export function conter({ xf, yf, wf }, aspectoImg, aspectoPag) {
  const hf = wf / (aspectoImg * aspectoPag); // aspectoPag = altura/largura da página exibida
  return {
    xf: Math.min(Math.max(0, xf), Math.max(0, 1 - wf)),
    yf: Math.min(Math.max(0, yf), Math.max(0, 1 - hf)),
    wf, hf,
  };
}
