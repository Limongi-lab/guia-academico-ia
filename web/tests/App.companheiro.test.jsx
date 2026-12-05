import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import App from "../src/App.jsx";
import { ROTULOS_POSE } from "../src/poses.js";

afterEach(cleanup);

const ok = {
  resposta: "Resposta [1]",
  recusou: false,
  motivo_recusa: null,
  citacoes: [{ indice: 1, citacao: "Art. 1", titulo_doc: "Norma", url: "https://exemplo.test/n.pdf", texto: "Texto" }],
  tempos: { recuperacao_s: 1, geracao_s: 1, total_s: 2 },
  tokens: { entrada: 1, saida: 1 },
};

const recusa = { ...ok, resposta: "", recusou: true, motivo_recusa: "nao_encontrado", citacoes: [] };

function controlada() {
  const chamadas = [];
  const fn = vi.fn(() => new Promise((resolve, reject) => { chamadas.push({ resolve, reject }); }));
  return { fn, chamadas };
}

function perguntar(texto) {
  fireEvent.change(screen.getByLabelText("Sua pergunta"), { target: { value: texto } });
  fireEvent.click(screen.getByRole("button", { name: "Perguntar" }));
}

function digitar(texto) {
  fireEvent.change(screen.getByLabelText("Sua pergunta"), { target: { value: texto } });
}

function companheiro() {
  return within(screen.getByTestId("companheiro")).getByRole("img");
}

describe("robo companheiro durante a conversa", () => {
  it("nao existe na tela inicial", () => {
    render(<App perguntarFn={vi.fn()} />);
    expect(screen.queryByTestId("companheiro")).toBeNull();
    expect(screen.getByTestId("palco")).not.toBeNull();
  });

  it("aparece grande depois da primeira pergunta, pensando, e o palco some", () => {
    const { fn } = controlada();
    render(<App perguntarFn={fn} />);
    perguntar("Qual o prazo?");
    expect(screen.queryByTestId("palco")).toBeNull();
    const robo = companheiro();
    expect(robo.getAttribute("data-pose")).toBe("pensando");
    expect(robo.getAttribute("data-tamanho")).toBe("grande");
  });

  it("aponta quando ha resposta com fontes", async () => {
    const { fn, chamadas } = controlada();
    render(<App perguntarFn={fn} />);
    perguntar("Qual o prazo?");
    await act(async () => { chamadas[0].resolve(ok); });
    expect(companheiro().getAttribute("aria-label")).toBe(ROTULOS_POSE.apontando);
  });

  it("recusa quando o sistema recusa", async () => {
    const { fn, chamadas } = controlada();
    render(<App perguntarFn={fn} />);
    perguntar("Pergunta fora do escopo");
    await act(async () => { chamadas[0].resolve(recusa); });
    expect(companheiro().getAttribute("aria-label")).toBe(ROTULOS_POSE.recusando);
  });

  it("mostra erro quando a chamada falha", async () => {
    const { fn, chamadas } = controlada();
    render(<App perguntarFn={fn} />);
    perguntar("Qual o prazo?");
    await act(async () => { chamadas[0].reject(new Error("fora do ar")); });
    expect(companheiro().getAttribute("aria-label")).toBe(ROTULOS_POSE.erro);
  });

  it("ouve quando a pessoa digita a proxima pergunta e volta ao terminar de apagar", async () => {
    const { fn, chamadas } = controlada();
    render(<App perguntarFn={fn} />);
    perguntar("Primeira");
    await act(async () => { chamadas[0].resolve(ok); });
    digitar("Segunda pergunta");
    expect(companheiro().getAttribute("data-pose")).toBe("ouvindo");
    digitar("   ");
    expect(companheiro().getAttribute("data-pose")).toBe("apontando");
    digitar("");
    expect(companheiro().getAttribute("data-pose")).toBe("apontando");
  });

  it("continua pensando enquanto espera, mesmo que a pessoa digite", () => {
    const { fn } = controlada();
    render(<App perguntarFn={fn} />);
    perguntar("Primeira");
    digitar("Ja escrevendo a segunda");
    expect(companheiro().getAttribute("data-pose")).toBe("pensando");
  });

  it("acompanha sempre a ultima mensagem", async () => {
    const { fn, chamadas } = controlada();
    render(<App perguntarFn={fn} />);
    perguntar("Primeira");
    await act(async () => { chamadas[0].resolve(recusa); });
    expect(companheiro().getAttribute("data-pose")).toBe("recusando");
    perguntar("Segunda");
    expect(companheiro().getAttribute("data-pose")).toBe("pensando");
    await act(async () => { chamadas[1].resolve(ok); });
    expect(companheiro().getAttribute("data-pose")).toBe("apontando");
  });

  it("segue o ponteiro com os olhos", async () => {
    const { fn, chamadas } = controlada();
    render(<App perguntarFn={fn} />);
    perguntar("Qual o prazo?");
    await act(async () => { chamadas[0].resolve(ok); });
    const robo = companheiro();
    robo.getBoundingClientRect = () => ({ left: 100, top: 100, width: 200, height: 200 });
    fireEvent.mouseMove(window, { clientX: 1200, clientY: 200 });
    expect(robo.style.getPropertyValue("--olho-x")).toBe("7px");
  });

  it("nao tira o avatar pequeno das mensagens", async () => {
    const { fn, chamadas } = controlada();
    render(<App perguntarFn={fn} />);
    perguntar("Qual o prazo?");
    await act(async () => { chamadas[0].resolve(ok); });
    const artigo = screen.getAllByRole("article")[0];
    const avatar = within(artigo).getByRole("img");
    expect(avatar.getAttribute("data-tamanho")).toBe("pequeno");
    expect(within(artigo).getAllByRole("img")).toHaveLength(1);
  });
});
