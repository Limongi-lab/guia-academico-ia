import { describe, expect, it, vi } from "vitest";
import { ErroApi, perguntar } from "../src/api.js";

function resposta(status, corpo = {}, cabecalhos = {}) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: (nome) => cabecalhos[nome] ?? null },
    json: async () => corpo,
  };
}

const BASE = { pergunta: "Qual a nota?", instituicao: "ufu", baseUrl: "http://api.test" };

describe("perguntar", () => {
  it("envia o corpo e devolve o JSON da resposta", async () => {
    const fetchFn = vi.fn().mockResolvedValue(resposta(200, { resposta: "ok" }));
    const r = await perguntar({ ...BASE, fetchFn });
    expect(r).toEqual({ resposta: "ok" });
    const [url, opcoes] = fetchFn.mock.calls[0];
    expect(url).toBe("http://api.test/perguntar");
    expect(opcoes.method).toBe("POST");
    expect(opcoes.headers["Content-Type"]).toBe("application/json");
    expect(JSON.parse(opcoes.body)).toEqual({ pergunta: "Qual a nota?", instituicao: "ufu" });
  });

  it("repassa o sinal de cancelamento", async () => {
    const fetchFn = vi.fn().mockResolvedValue(resposta(200, {}));
    const controlador = new AbortController();
    await perguntar({ ...BASE, fetchFn, signal: controlador.signal });
    expect(fetchFn.mock.calls[0][1].signal).toBe(controlador.signal);
  });

  it.each([
    [422, "entrada", /entre 1 e 500/],
    [503, "teto", /limite diário/],
    [502, "modelo", /modelo de linguagem/],
    [500, "servidor", /erro no servidor/],
    [418, "servidor", /erro no servidor/],
  ])("status %i vira erro do tipo %s", async (status, tipo, texto) => {
    const fetchFn = vi.fn().mockResolvedValue(resposta(status, { detail: "x" }));
    const erro = await perguntar({ ...BASE, fetchFn }).catch((e) => e);
    expect(erro).toBeInstanceOf(ErroApi);
    expect(erro.tipo).toBe(tipo);
    expect(erro.message).toMatch(texto);
    expect(erro.status).toBe(status);
  });

  it("429 traz o tempo de espera do cabeçalho Retry-After", async () => {
    const fetchFn = vi.fn().mockResolvedValue(resposta(429, {}, { "Retry-After": "42" }));
    const erro = await perguntar({ ...BASE, fetchFn }).catch((e) => e);
    expect(erro.tipo).toBe("limite");
    expect(erro.retryAfter).toBe(42);
    expect(erro.message).toMatch(/42 s/);
  });

  it("429 sem Retry-After usa mensagem genérica", async () => {
    const fetchFn = vi.fn().mockResolvedValue(resposta(429));
    const erro = await perguntar({ ...BASE, fetchFn }).catch((e) => e);
    expect(erro.message).toMatch(/instantes/);
    expect(erro.retryAfter).toBeNull();
  });

  it("falha de rede vira erro amigável", async () => {
    const fetchFn = vi.fn().mockRejectedValue(new TypeError("Failed to fetch"));
    const erro = await perguntar({ ...BASE, fetchFn }).catch((e) => e);
    expect(erro).toBeInstanceOf(ErroApi);
    expect(erro.tipo).toBe("rede");
    expect(erro.message).not.toMatch(/Failed to fetch/);
  });

  it("cancelamento é repassado sem virar erro de rede", async () => {
    const abortar = Object.assign(new Error("abortado"), { name: "AbortError" });
    const fetchFn = vi.fn().mockRejectedValue(abortar);
    const erro = await perguntar({ ...BASE, fetchFn }).catch((e) => e);
    expect(erro.name).toBe("AbortError");
    expect(erro).not.toBeInstanceOf(ErroApi);
  });
});
