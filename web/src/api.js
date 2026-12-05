export const URL_PADRAO = import.meta.env?.VITE_API_URL || "http://127.0.0.1:8000";

export class ErroApi extends Error {
  constructor(tipo, mensagem, extra = {}) {
    super(mensagem);
    this.tipo = tipo;
    Object.assign(this, extra);
  }
}

function mensagemDoStatus(status, retryAfter) {
  if (status === 422) return { tipo: "entrada", mensagem: "Confira a pergunta: ela precisa ter entre 1 e 500 caracteres." };
  if (status === 429) {
    const espera = Number.isFinite(retryAfter) && retryAfter > 0 ? ` Tente de novo em cerca de ${retryAfter} s.` : " Tente de novo em instantes.";
    return { tipo: "limite", mensagem: `Muitas perguntas em pouco tempo.${espera}` };
  }
  if (status === 503) return { tipo: "teto", mensagem: "O limite diário de uso foi atingido. Tente novamente amanhã." };
  if (status === 502) return { tipo: "modelo", mensagem: "O modelo de linguagem não respondeu. Tente novamente em instantes." };
  return { tipo: "servidor", mensagem: "Ocorreu um erro no servidor. Tente novamente em instantes." };
}

export async function perguntar({ pergunta, instituicao, baseUrl = URL_PADRAO, signal, fetchFn = fetch }) {
  let resposta;
  try {
    resposta = await fetchFn(`${baseUrl}/perguntar`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pergunta, instituicao }),
      signal,
    });
  } catch (erro) {
    if (erro?.name === "AbortError") throw erro;
    throw new ErroApi("rede", "Não consegui falar com o servidor. Verifique a conexão e tente de novo.");
  }
  if (resposta.ok) return resposta.json();
  const retryAfter = Number.parseInt(resposta.headers?.get?.("Retry-After") ?? "", 10);
  const { tipo, mensagem } = mensagemDoStatus(resposta.status, retryAfter);
  throw new ErroApi(tipo, mensagem, { status: resposta.status, retryAfter: Number.isFinite(retryAfter) ? retryAfter : null });
}
