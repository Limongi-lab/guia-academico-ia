import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import App from "../src/App.jsx";
import { ROTULOS_POSE } from "../src/poses.js";

afterEach(cleanup);

const resultadoOk = {
  resposta: "Resposta com fonte [1]",
  recusou: false,
  motivo_recusa: null,
  citacoes: [
    { indice: 1, citacao: "Art. 1", titulo_doc: "Norma", url: "https://exemplo.test/n.pdf", texto: "Texto do artigo" },
  ],
  tempos: { recuperacao_s: 1.2, geracao_s: 0.8, total_s: 2 },
  tokens: { entrada: 100, saida: 20 },
};

const resultadoRecusa = {
  resposta: "",
  recusou: true,
  motivo_recusa: "nao_encontrado",
  citacoes: [],
  tempos: { recuperacao_s: 1, geracao_s: 0.5, total_s: 1.5 },
  tokens: { entrada: 10, saida: 1 },
};

function controlada() {
  const chamadas = [];
  const fn = vi.fn(
    () =>
      new Promise((resolve, reject) => {
        chamadas.push({ resolve, reject });
      })
  );
  return { fn, chamadas };
}

function perguntar(texto) {
  fireEvent.change(screen.getByLabelText("Sua pergunta"), { target: { value: texto } });
  fireEvent.click(screen.getByRole("button", { name: "Perguntar" }));
}

describe("App com robo", () => {
  it("mostra o robo grande acenando na tela inicial", () => {
    render(<App perguntarFn={vi.fn()} />);
    const palco = screen.getByTestId("palco");
    const robo = within(palco).getByRole("img", { name: ROTULOS_POSE.acenando });
    expect(robo.getAttribute("data-tamanho")).toBe("grande");
  });

  it("tira o palco e mostra o robo pensando enquanto espera a resposta", () => {
    const { fn } = controlada();
    render(<App perguntarFn={fn} />);
    perguntar("Qual o prazo?");
    expect(screen.queryByTestId("palco")).toBeNull();
    const turno = screen.getAllByRole("article")[0];
    const robo = within(turno).getByRole("img", { name: ROTULOS_POSE.pensando });
    expect(robo.getAttribute("data-tamanho")).toBe("pequeno");
  });

  it("muda para apontando quando chega uma resposta com fontes", async () => {
    const { fn, chamadas } = controlada();
    render(<App perguntarFn={fn} />);
    perguntar("Qual o prazo?");
    await act(async () => {
      chamadas[0].resolve(resultadoOk);
    });
    const turno = screen.getAllByRole("article")[0];
    expect(within(turno).getByRole("img", { name: ROTULOS_POSE.apontando })).not.toBeNull();
    expect(within(turno).queryByRole("img", { name: ROTULOS_POSE.pensando })).toBeNull();
  });

  it("muda para recusando quando o sistema recusa", async () => {
    const { fn, chamadas } = controlada();
    render(<App perguntarFn={fn} />);
    perguntar("Pergunta fora do escopo");
    await act(async () => {
      chamadas[0].resolve(resultadoRecusa);
    });
    const turno = screen.getAllByRole("article")[0];
    expect(within(turno).getByRole("img", { name: ROTULOS_POSE.recusando })).not.toBeNull();
  });

  it("muda para erro quando a chamada falha", async () => {
    const { fn, chamadas } = controlada();
    render(<App perguntarFn={fn} />);
    perguntar("Qual o prazo?");
    await act(async () => {
      chamadas[0].reject(new Error("Servidor fora do ar"));
    });
    const turno = screen.getAllByRole("article")[0];
    expect(within(turno).getByRole("img", { name: ROTULOS_POSE.erro })).not.toBeNull();
    expect(within(turno).getByRole("alert").textContent).toContain("Servidor fora do ar");
  });

  it("cada mensagem guarda a propria pose", async () => {
    const { fn, chamadas } = controlada();
    render(<App perguntarFn={fn} />);
    perguntar("Primeira pergunta");
    await act(async () => {
      chamadas[0].resolve(resultadoRecusa);
    });
    perguntar("Segunda pergunta");
    const turnos = screen.getAllByRole("article");
    expect(turnos).toHaveLength(2);
    expect(within(turnos[0]).getByRole("img", { name: ROTULOS_POSE.recusando })).not.toBeNull();
    expect(within(turnos[1]).getByRole("img", { name: ROTULOS_POSE.pensando })).not.toBeNull();
    await act(async () => {
      chamadas[1].resolve(resultadoOk);
    });
    const depois = screen.getAllByRole("article");
    expect(within(depois[0]).getByRole("img", { name: ROTULOS_POSE.recusando })).not.toBeNull();
    expect(within(depois[1]).getByRole("img", { name: ROTULOS_POSE.apontando })).not.toBeNull();
  });

  it("mantem um unico robo por mensagem", async () => {
    const { fn, chamadas } = controlada();
    render(<App perguntarFn={fn} />);
    perguntar("Qual o prazo?");
    await act(async () => {
      chamadas[0].resolve(resultadoOk);
    });
    const turno = screen.getAllByRole("article")[0];
    expect(within(turno).getAllByRole("img")).toHaveLength(1);
  });

  it("o robo do palco passa a ouvir enquanto a pessoa digita", () => {
    render(<App perguntarFn={vi.fn()} />);
    const palco = screen.getByTestId("palco");
    expect(within(palco).getByRole("img", { name: ROTULOS_POSE.acenando })).not.toBeNull();
    fireEvent.change(screen.getByLabelText("Sua pergunta"), { target: { value: "Qual o prazo" } });
    expect(within(palco).getByRole("img", { name: ROTULOS_POSE.ouvindo })).not.toBeNull();
    fireEvent.change(screen.getByLabelText("Sua pergunta"), { target: { value: "   " } });
    expect(within(palco).getByRole("img", { name: ROTULOS_POSE.acenando })).not.toBeNull();
    fireEvent.change(screen.getByLabelText("Sua pergunta"), { target: { value: "" } });
    expect(within(palco).getByRole("img", { name: ROTULOS_POSE.acenando })).not.toBeNull();
  });

  it("o robo do palco segue o ponteiro, mas o avatar das mensagens nao", async () => {
    const { fn, chamadas } = controlada();
    render(<App perguntarFn={fn} />);
    const palco = screen.getByTestId("palco");
    const roboPalco = within(palco).getByRole("img");
    roboPalco.getBoundingClientRect = () => ({ left: 100, top: 100, width: 200, height: 200 });
    fireEvent.mouseMove(window, { clientX: 1200, clientY: 200 });
    expect(roboPalco.style.getPropertyValue("--olho-x")).toBe("7px");
    perguntar("Qual o prazo?");
    await act(async () => {
      chamadas[0].resolve(resultadoOk);
    });
    const avatar = within(screen.getAllByRole("article")[0]).getByRole("img");
    avatar.getBoundingClientRect = () => ({ left: 100, top: 100, width: 200, height: 200 });
    fireEvent.mouseMove(window, { clientX: -900, clientY: 200 });
    expect(avatar.style.getPropertyValue("--olho-x")).toBe("");
  });
});
