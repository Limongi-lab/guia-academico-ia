import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import App from "../src/App.jsx";
import { ErroApi } from "../src/api.js";

function resultado(mudancas = {}) {
  return {
    resposta: "O CRA mínimo é 85 pontos [1].",
    recusou: false,
    motivo_recusa: null,
    citacoes: [
      {
        indice: 1,
        citacao: "Art. 157, p. 39",
        titulo_doc: "Normas Gerais da Graduação",
        url: "http://exemplo.edu.br/normas.pdf",
        texto: "Art. 157. O exame de suficiência será concedido...",
      },
    ],
    tempos: { recuperacao_s: 12.34, geracao_s: 1.5, total_s: 13.84 },
    tokens: { entrada: 700, saida: 50 },
    ...mudancas,
  };
}

async function perguntarAlgo(usuario, texto = "Qual o CRA mínimo?") {
  await usuario.type(screen.getByLabelText("Sua pergunta"), texto);
  await usuario.click(screen.getByRole("button", { name: "Perguntar" }));
}

describe("avisos e tela inicial", () => {
  it("mostra o aviso de que não é canal oficial e o de privacidade", () => {
    render(<App perguntarFn={vi.fn()} />);
    expect(screen.getByText(/não é um canal oficial/i)).toBeInTheDocument();
    expect(screen.getByText(/Google pode usar o conteúdo/i)).toBeInTheDocument();
  });

  it("começa com UFU escolhida e exemplos da UFU", () => {
    render(<App perguntarFn={vi.fn()} />);
    expect(screen.getByRole("radio", { name: "UFU" })).toBeChecked();
    expect(screen.getByRole("button", { name: /CRA mínimo para pedir exame/ })).toBeInTheDocument();
  });

  it("trocar a instituição troca os exemplos", async () => {
    const usuario = userEvent.setup();
    render(<App perguntarFn={vi.fn()} />);
    await usuario.click(screen.getByRole("radio", { name: "UNIUBE" }));
    expect(screen.getByRole("button", { name: /Regimento Geral/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /CRA mínimo para pedir exame/ })).not.toBeInTheDocument();
  });

  it("clicar num exemplo só preenche o campo, sem enviar", async () => {
    const perguntarFn = vi.fn();
    const usuario = userEvent.setup();
    render(<App perguntarFn={perguntarFn} />);
    await usuario.click(screen.getByRole("button", { name: /CRA mínimo para pedir exame/ }));
    expect(screen.getByLabelText("Sua pergunta")).toHaveValue("Qual o CRA mínimo para pedir exame de suficiência?");
    expect(perguntarFn).not.toHaveBeenCalled();
  });
});

describe("envio", () => {
  it("o botão fica desabilitado com campo vazio ou só espaços", async () => {
    const usuario = userEvent.setup();
    render(<App perguntarFn={vi.fn()} />);
    const botao = screen.getByRole("button", { name: "Perguntar" });
    expect(botao).toBeDisabled();
    await usuario.type(screen.getByLabelText("Sua pergunta"), "   ");
    expect(botao).toBeDisabled();
  });

  it("acima de 500 caracteres não envia e mostra o contador excedido", async () => {
    const usuario = userEvent.setup();
    render(<App perguntarFn={vi.fn()} />);
    const campo = screen.getByLabelText("Sua pergunta");
    await usuario.click(campo);
    await usuario.paste("x".repeat(501));
    expect(screen.getByText("501/500")).toHaveClass("excedido");
    expect(screen.getByRole("button", { name: "Perguntar" })).toBeDisabled();
  });

  it("envia pergunta sem espaços nas pontas e a instituição escolhida", async () => {
    const perguntarFn = vi.fn().mockResolvedValue(resultado());
    const usuario = userEvent.setup();
    render(<App perguntarFn={perguntarFn} />);
    await usuario.click(screen.getByRole("radio", { name: "UNIUBE" }));
    await perguntarAlgo(usuario, "  Como trancar?  ");
    await waitFor(() => expect(perguntarFn).toHaveBeenCalledTimes(1));
    expect(perguntarFn).toHaveBeenCalledWith({ pergunta: "Como trancar?", instituicao: "uniube" });
  });

  it("mostra carregando, depois a resposta, e limpa o campo", async () => {
    let concluir;
    const perguntarFn = vi.fn().mockReturnValue(new Promise((r) => { concluir = r; }));
    const usuario = userEvent.setup();
    render(<App perguntarFn={perguntarFn} />);
    await perguntarAlgo(usuario);
    expect(screen.getByText(/Buscando nas normas/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Perguntando..." })).toBeDisabled();
    expect(screen.getByLabelText("Sua pergunta")).toHaveValue("");
    concluir(resultado());
    expect(await screen.findByText(/O CRA mínimo é 85 pontos/)).toBeInTheDocument();
    expect(screen.queryByText(/Buscando nas normas/)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Perguntar" })).toBeDisabled();
  });

  it("depois de 8 segundos avisa que a busca pode demorar", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const perguntarFn = vi.fn().mockReturnValue(new Promise(() => {}));
      const usuario = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<App perguntarFn={perguntarFn} />);
      await perguntarAlgo(usuario);
      expect(screen.getByText(/Buscando nas normas/)).toBeInTheDocument();
      await act(async () => {
        await vi.advanceTimersByTimeAsync(8100);
      });
      expect(screen.getByText(/até 30 segundos/)).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it("não permite um segundo envio enquanto o primeiro não terminou", async () => {
    const perguntarFn = vi.fn().mockReturnValue(new Promise(() => {}));
    const usuario = userEvent.setup();
    render(<App perguntarFn={perguntarFn} />);
    await perguntarAlgo(usuario);
    await usuario.type(screen.getByLabelText("Sua pergunta"), "outra");
    expect(screen.getByRole("button", { name: "Perguntando..." })).toBeDisabled();
    expect(perguntarFn).toHaveBeenCalledTimes(1);
  });
});

describe("resposta", () => {
  it("mostra tempos e tokens de forma discreta", async () => {
    const usuario = userEvent.setup();
    render(<App perguntarFn={vi.fn().mockResolvedValue(resultado())} />);
    await perguntarAlgo(usuario);
    expect(await screen.findByText(/Busca 12,3 s · geração 1,5 s · 750 tokens/)).toBeInTheDocument();
  });

  it("tokens ausentes não aparecem", async () => {
    const usuario = userEvent.setup();
    const r = resultado({ tokens: { entrada: null, saida: null } });
    render(<App perguntarFn={vi.fn().mockResolvedValue(r)} />);
    await perguntarAlgo(usuario);
    const rodape = await screen.findByText(/Busca 12,3 s/);
    expect(rodape.textContent).not.toMatch(/tokens/);
  });

  it("a marca [1] vira botão que abre o texto do artigo", async () => {
    const usuario = userEvent.setup();
    render(<App perguntarFn={vi.fn().mockResolvedValue(resultado())} />);
    await perguntarAlgo(usuario);
    const marca = await screen.findByRole("button", { name: "Ver fonte 1" });
    expect(screen.queryByText(/O exame de suficiência será concedido/)).not.toBeInTheDocument();
    await usuario.click(marca);
    expect(screen.getByText(/O exame de suficiência será concedido/)).toBeInTheDocument();
    await usuario.click(marca);
    expect(screen.queryByText(/O exame de suficiência será concedido/)).not.toBeInTheDocument();
  });

  it("o botão da fonte alterna o texto e o link abre o documento em nova aba", async () => {
    const usuario = userEvent.setup();
    render(<App perguntarFn={vi.fn().mockResolvedValue(resultado())} />);
    await perguntarAlgo(usuario);
    const lista = await screen.findByRole("list", { name: "Fontes citadas" });
    await usuario.click(within(lista).getByRole("button", { name: "Ver texto do artigo" }));
    expect(within(lista).getByRole("button", { name: "Esconder texto do artigo" })).toBeInTheDocument();
    const link = within(lista).getByRole("link", { name: "Abrir documento original" });
    expect(link).toHaveAttribute("href", "http://exemplo.edu.br/normas.pdf");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link.getAttribute("rel")).toContain("noopener");
  });

  it("marca de citação sem fonte correspondente fica como texto comum", async () => {
    const usuario = userEvent.setup();
    const r = resultado({ resposta: "Vale [1] e também [7]." });
    render(<App perguntarFn={vi.fn().mockResolvedValue(r)} />);
    await perguntarAlgo(usuario);
    await screen.findByText(/Vale/);
    expect(screen.getAllByRole("button", { name: /Ver fonte/ })).toHaveLength(1);
    expect(screen.getByText("[7]")).toBeInTheDocument();
  });

  it("citação sem texto mostra aviso de texto indisponível", async () => {
    const usuario = userEvent.setup();
    const r = resultado();
    r.citacoes[0].texto = "";
    render(<App perguntarFn={vi.fn().mockResolvedValue(r)} />);
    await perguntarAlgo(usuario);
    await usuario.click(await screen.findByRole("button", { name: "Ver texto do artigo" }));
    expect(screen.getByText("Texto do artigo indisponível.")).toBeInTheDocument();
  });

  it("recusa mostra o estado 'não encontrei' e nenhuma fonte", async () => {
    const usuario = userEvent.setup();
    const r = resultado({ recusou: true, motivo_recusa: "llm_recusou", citacoes: [], resposta: "Não encontrei nos documentos." });
    render(<App perguntarFn={vi.fn().mockResolvedValue(r)} />);
    await perguntarAlgo(usuario);
    expect(await screen.findByText("Não encontrei isso nos documentos.")).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Fontes citadas" })).not.toBeInTheDocument();
  });

  it("o link de feedback abre uma issue com pergunta e fontes", async () => {
    const usuario = userEvent.setup();
    render(<App perguntarFn={vi.fn().mockResolvedValue(resultado())} />);
    await perguntarAlgo(usuario, "Qual o CRA mínimo?");
    const link = await screen.findByRole("link", { name: "Reportar problema nesta resposta" });
    const url = new URL(link.getAttribute("href"));
    expect(url.origin + url.pathname).toBe("https://github.com/Limongi-lab/guia-academico-ia/issues/new");
    expect(url.searchParams.get("body")).toContain("Qual o CRA mínimo?");
    expect(url.searchParams.get("body")).toContain("Art. 157, p. 39");
    expect(link).toHaveAttribute("target", "_blank");
  });
});

describe("erros", () => {
  it("mostra a mensagem do erro e libera um novo envio", async () => {
    const perguntarFn = vi
      .fn()
      .mockRejectedValueOnce(new ErroApi("limite", "Muitas perguntas em pouco tempo. Tente de novo em cerca de 30 s."))
      .mockResolvedValueOnce(resultado());
    const usuario = userEvent.setup();
    render(<App perguntarFn={perguntarFn} />);
    await perguntarAlgo(usuario, "primeira");
    expect(await screen.findByRole("alert")).toHaveTextContent(/cerca de 30 s/);
    await perguntarAlgo(usuario, "segunda");
    expect(await screen.findByText(/O CRA mínimo é 85 pontos/)).toBeInTheDocument();
    expect(perguntarFn).toHaveBeenCalledTimes(2);
  });

  it("erro sem mensagem usa texto genérico", async () => {
    const usuario = userEvent.setup();
    render(<App perguntarFn={vi.fn().mockRejectedValue({})} />);
    await perguntarAlgo(usuario);
    expect(await screen.findByRole("alert")).toHaveTextContent("Ocorreu um erro inesperado.");
  });

  it("a conversa guarda os turnos em ordem", async () => {
    const perguntarFn = vi.fn().mockResolvedValue(resultado());
    const usuario = userEvent.setup();
    render(<App perguntarFn={perguntarFn} />);
    await perguntarAlgo(usuario, "primeira pergunta");
    await screen.findAllByText(/O CRA mínimo é 85 pontos/);
    await perguntarAlgo(usuario, "segunda pergunta");
    await waitFor(() => expect(screen.getAllByRole("article")).toHaveLength(2));
    const artigos = screen.getAllByRole("article");
    expect(artigos[0]).toHaveTextContent("primeira pergunta");
    expect(artigos[1]).toHaveTextContent("segunda pergunta");
  });
});
