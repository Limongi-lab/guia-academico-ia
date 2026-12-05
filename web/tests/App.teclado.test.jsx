import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import App from "../src/App.jsx";

afterEach(cleanup);

const resultado = {
  resposta: "Resposta [1]",
  recusou: false,
  motivo_recusa: null,
  citacoes: [{ indice: 1, citacao: "Art. 1", titulo_doc: "Norma", url: "https://exemplo.test/n.pdf", texto: "Texto" }],
  tempos: { recuperacao_s: 1, geracao_s: 1, total_s: 2 },
  tokens: { entrada: 1, saida: 1 },
};

function campo() {
  return screen.getByLabelText("Sua pergunta");
}

function digitar(texto) {
  fireEvent.change(campo(), { target: { value: texto } });
}

describe("Enter envia e Shift+Enter quebra linha", () => {
  it("Enter envia a pergunta sem espacos nas pontas e limpa o campo", async () => {
    const fn = vi.fn().mockResolvedValue(resultado);
    render(<App perguntarFn={fn} />);
    digitar("  Qual o prazo?  ");
    await act(async () => {
      fireEvent.keyDown(campo(), { key: "Enter" });
    });
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenCalledWith({ pergunta: "Qual o prazo?", instituicao: "ufu" });
    expect(campo().value).toBe("");
    expect(screen.getAllByRole("article")).toHaveLength(1);
  });

  it("Enter envia com a instituicao escolhida", async () => {
    const fn = vi.fn().mockResolvedValue(resultado);
    render(<App perguntarFn={fn} />);
    fireEvent.click(screen.getByRole("radio", { name: "UNIUBE" }));
    digitar("Como trancar a matricula?");
    await act(async () => {
      fireEvent.keyDown(campo(), { key: "Enter" });
    });
    expect(fn).toHaveBeenCalledWith({ pergunta: "Como trancar a matricula?", instituicao: "uniube" });
  });

  it("Enter nao deixa o navegador inserir uma quebra de linha", async () => {
    const fn = vi.fn().mockResolvedValue(resultado);
    render(<App perguntarFn={fn} />);
    digitar("Qual o prazo?");
    let naoCancelado;
    await act(async () => {
      naoCancelado = fireEvent.keyDown(campo(), { key: "Enter" });
    });
    expect(naoCancelado).toBe(false);
  });

  it("Shift+Enter nao envia e deixa o navegador quebrar a linha", () => {
    const fn = vi.fn();
    render(<App perguntarFn={fn} />);
    digitar("Qual o prazo?");
    const naoCancelado = fireEvent.keyDown(campo(), { key: "Enter", shiftKey: true });
    expect(naoCancelado).toBe(true);
    expect(fn).not.toHaveBeenCalled();
    expect(campo().value).toBe("Qual o prazo?");
  });

  it("Enter durante composicao de acento nao envia", () => {
    const fn = vi.fn();
    render(<App perguntarFn={fn} />);
    digitar("Qual o prazo?");
    const naoCancelado = fireEvent.keyDown(campo(), { key: "Enter", isComposing: true });
    expect(naoCancelado).toBe(true);
    expect(fn).not.toHaveBeenCalled();
  });

  it("outras teclas nao enviam", () => {
    const fn = vi.fn();
    render(<App perguntarFn={fn} />);
    digitar("Qual o prazo?");
    fireEvent.keyDown(campo(), { key: "a" });
    fireEvent.keyDown(campo(), { key: "Tab" });
    fireEvent.keyDown(campo(), { key: " " });
    expect(fn).not.toHaveBeenCalled();
  });

  it("Enter com o campo vazio ou so com espacos nao envia e nao quebra linha", () => {
    const fn = vi.fn();
    render(<App perguntarFn={fn} />);
    expect(fireEvent.keyDown(campo(), { key: "Enter" })).toBe(false);
    digitar("   ");
    expect(fireEvent.keyDown(campo(), { key: "Enter" })).toBe(false);
    expect(fn).not.toHaveBeenCalled();
  });

  it("Enter nao envia enquanto a pergunta anterior esta em andamento", async () => {
    let liberar;
    const fn = vi.fn(() => new Promise((resolve) => { liberar = resolve; }));
    render(<App perguntarFn={fn} />);
    digitar("Primeira");
    await act(async () => {
      fireEvent.keyDown(campo(), { key: "Enter" });
    });
    digitar("Segunda");
    await act(async () => {
      fireEvent.keyDown(campo(), { key: "Enter" });
    });
    expect(fn).toHaveBeenCalledTimes(1);
    expect(campo().value).toBe("Segunda");
    await act(async () => {
      liberar(resultado);
    });
  });

  it("Enter nao envia acima do limite de 500 caracteres", () => {
    const fn = vi.fn();
    render(<App perguntarFn={fn} />);
    digitar("a".repeat(501));
    fireEvent.keyDown(campo(), { key: "Enter" });
    expect(fn).not.toHaveBeenCalled();
  });

  it("Enter envia exatamente 500 caracteres", async () => {
    const fn = vi.fn().mockResolvedValue(resultado);
    render(<App perguntarFn={fn} />);
    digitar("a".repeat(500));
    await act(async () => {
      fireEvent.keyDown(campo(), { key: "Enter" });
    });
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("o botao Perguntar continua enviando", async () => {
    const fn = vi.fn().mockResolvedValue(resultado);
    render(<App perguntarFn={fn} />);
    digitar("Qual o prazo?");
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Perguntar" }));
    });
    expect(fn).toHaveBeenCalledTimes(1);
  });
});
