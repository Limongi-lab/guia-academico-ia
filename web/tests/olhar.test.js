import { describe, expect, it } from "vitest";
import { calcularOlhar } from "../src/olhar.js";

const caixa = { left: 100, top: 100, width: 200, height: 200 };

describe("calcularOlhar", () => {
  it("fica parado quando o ponteiro esta no centro", () => {
    expect(calcularOlhar({ ponteiro: { x: 200, y: 200 }, caixa, maximo: 6 })).toEqual({ x: 0, y: 0 });
  });

  it("vai ao maximo para a direita quando o ponteiro esta longe", () => {
    expect(calcularOlhar({ ponteiro: { x: 1200, y: 200 }, caixa, maximo: 6 })).toEqual({ x: 6, y: 0 });
  });

  it("vai ao maximo para a esquerda", () => {
    expect(calcularOlhar({ ponteiro: { x: -900, y: 200 }, caixa, maximo: 6 })).toEqual({ x: -6, y: 0 });
  });

  it("vai para cima e para baixo", () => {
    expect(calcularOlhar({ ponteiro: { x: 200, y: -800 }, caixa, maximo: 4 })).toEqual({ x: 0, y: -4 });
    expect(calcularOlhar({ ponteiro: { x: 200, y: 1500 }, caixa, maximo: 4 })).toEqual({ x: 0, y: 4 });
  });

  it("nunca passa do maximo na diagonal", () => {
    const { x, y } = calcularOlhar({ ponteiro: { x: 2000, y: 2000 }, caixa, maximo: 6 });
    expect(Math.hypot(x, y)).toBeLessThanOrEqual(6.01);
    expect(x).toBeGreaterThan(0);
    expect(y).toBeGreaterThan(0);
    expect(x).toBeCloseTo(y, 1);
  });

  it("anda menos quando o ponteiro esta perto", () => {
    const perto = calcularOlhar({ ponteiro: { x: 250, y: 200 }, caixa, maximo: 6 });
    const longe = calcularOlhar({ ponteiro: { x: 1200, y: 200 }, caixa, maximo: 6 });
    expect(perto.x).toBeGreaterThan(0);
    expect(perto.x).toBeLessThan(longe.x);
  });

  it("proporcional ao maximo", () => {
    const a = calcularOlhar({ ponteiro: { x: 1200, y: 200 }, caixa, maximo: 3 });
    const b = calcularOlhar({ ponteiro: { x: 1200, y: 200 }, caixa, maximo: 9 });
    expect(b.x).toBeCloseTo(a.x * 3, 5);
  });

  it("considera a posicao da caixa", () => {
    const deslocada = { left: 500, top: 500, width: 200, height: 200 };
    expect(calcularOlhar({ ponteiro: { x: 600, y: 600 }, caixa: deslocada, maximo: 6 })).toEqual({ x: 0, y: 0 });
    expect(calcularOlhar({ ponteiro: { x: 100, y: 600 }, caixa: deslocada, maximo: 6 }).x).toBeLessThan(0);
  });
});
