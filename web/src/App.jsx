import { useRef, useState } from "react";
import { perguntar as perguntarApi } from "./api.js";
import { AvisoOficial, AvisoPrivacidade } from "./Avisos.jsx";
import Mensagem from "./Mensagem.jsx";
import { EXEMPLOS, INSTITUICOES, LIMITE_PERGUNTA } from "./dados.js";

export default function App({ perguntarFn = perguntarApi }) {
  const [instituicao, setInstituicao] = useState("ufu");
  const [texto, setTexto] = useState("");
  const [turnos, setTurnos] = useState([]);
  const [ocupado, setOcupado] = useState(false);
  const proximoId = useRef(1);

  const limpo = texto.trim();
  const podeEnviar = !ocupado && limpo.length > 0 && texto.length <= LIMITE_PERGUNTA;

  function atualizar(id, mudancas) {
    setTurnos((atual) => atual.map((t) => (t.id === id ? { ...t, ...mudancas } : t)));
  }

  async function enviar(evento) {
    evento.preventDefault();
    if (!podeEnviar) return;
    const id = proximoId.current++;
    const pergunta = limpo;
    setTurnos((atual) => [...atual, { id, pergunta, instituicao, carregando: true, resultado: null, erro: null }]);
    setTexto("");
    setOcupado(true);
    try {
      const resultado = await perguntarFn({ pergunta, instituicao });
      atualizar(id, { carregando: false, resultado });
    } catch (erro) {
      atualizar(id, { carregando: false, erro: erro?.message || "Ocorreu um erro inesperado." });
    } finally {
      setOcupado(false);
    }
  }

  return (
    <div className="pagina">
      <header className="topo">
        <h1>Guia Acadêmico IA</h1>
        <p className="subtitulo">
          Perguntas sobre normas acadêmicas, com resposta citando artigo e página, e recusa quando a norma não cobre.
        </p>
        <AvisoOficial />
      </header>

      <main>
        <section className="conversa" aria-label="Conversa">
          {turnos.length === 0 && (
            <div className="vazio">
              <p>Escolha a instituição e faça uma pergunta, ou comece por um exemplo:</p>
              <div className="exemplos">
                {EXEMPLOS[instituicao].map((exemplo) => (
                  <button key={exemplo} type="button" className="exemplo" onClick={() => setTexto(exemplo)}>
                    {exemplo}
                  </button>
                ))}
              </div>
            </div>
          )}
          {turnos.map((turno) => (
            <Mensagem key={turno.id} turno={turno} />
          ))}
        </section>

        <form className="formulario" onSubmit={enviar}>
          <fieldset className="instituicoes">
            <legend>Instituição</legend>
            {INSTITUICOES.map((i) => (
              <label key={i.id} className={instituicao === i.id ? "escolhida" : ""}>
                <input
                  type="radio"
                  name="instituicao"
                  value={i.id}
                  checked={instituicao === i.id}
                  onChange={() => setInstituicao(i.id)}
                />
                {i.nome}
              </label>
            ))}
          </fieldset>
          <label className="campo" htmlFor="pergunta">
            Sua pergunta
          </label>
          <textarea
            id="pergunta"
            rows={3}
            value={texto}
            maxLength={LIMITE_PERGUNTA + 50}
            onChange={(e) => setTexto(e.target.value)}
            placeholder="Ex.: Qual o CRA mínimo para pedir exame de suficiência?"
          />
          <div className="linha-envio">
            <span className={texto.length > LIMITE_PERGUNTA ? "contador excedido" : "contador"}>
              {texto.length}/{LIMITE_PERGUNTA}
            </span>
            <button type="submit" disabled={!podeEnviar}>
              {ocupado ? "Perguntando..." : "Perguntar"}
            </button>
          </div>
        </form>
      </main>

      <footer className="rodape">
        <AvisoPrivacidade />
        <p>
          Código e resultados da avaliação em{" "}
          <a href="https://github.com/Limongi-lab/guia-academico-ia" target="_blank" rel="noopener noreferrer">
            github.com/Limongi-lab/guia-academico-ia
          </a>
        </p>
      </footer>
    </div>
  );
}
