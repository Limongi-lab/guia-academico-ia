export function calcularOlhar({ ponteiro, caixa, maximo }) {
  const centroX = caixa.left + caixa.width / 2;
  const centroY = caixa.top + caixa.height / 2;
  const dx = ponteiro.x - centroX;
  const dy = ponteiro.y - centroY;
  const distancia = Math.hypot(dx, dy);
  if (distancia === 0) return { x: 0, y: 0 };
  const alcance = Math.max(caixa.width, caixa.height) || 1;
  const forca = Math.min(1, distancia / alcance);
  const arredondar = (v) => Math.round(v * 100) / 100 + 0;
  return {
    x: arredondar((dx / distancia) * maximo * forca),
    y: arredondar((dy / distancia) * maximo * forca),
  };
}
