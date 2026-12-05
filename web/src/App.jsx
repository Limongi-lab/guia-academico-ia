import { useEffect, useRef, useState } from "react";
import { perguntar as perguntarApi } from "./api.js";
import { AvisoOficial, AvisoPrivacidade } from "./Avisos.jsx";
import Mensagem from "./Mensagem.jsx";
import Robo from "./Robo.jsx";
import { EXEMPLOS, INSTITUICOES, LIMITE_PERGUNTA, URL_REPOSITORIO } from "./dados.js";
import { poseDoCompanheiro } from "./poses.js";

export default function App({ perguntarFn = perguntarApi }) {
  const [instituicao, setInstituicao] = useState("ufu");
  const [texto, setTexto] = useState("");
  const [turnos, setTurnos] = useState([]);
  const [ocupado, setOcupado] = useState(false);
  const proximoId = useRef(1);
  const campoRef = useRef(null);

  const limpo = texto.trim();
  const podeEnviar = !ocupado && limpo.length > 0 && texto.length <= LIMITE_PERGUNTA;
  const poseCompanheiro = poseDoCompanheiro(turnos, limpo.length > 0);

  useEffect(() => {
    const el = campoRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [texto]);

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

  function aoPressionarTecla(evento) {
    if (evento.key !== "Enter" || evento.shiftKey) return;
    if (evento.nativeEvent?.isComposing || evento.keyCode === 229) return;
    enviar(evento);
  }

  return (
    <div className="pagina">
      <header className="topo">
        <div className="topo-barra">
          <div className="marca-grupo">
            <img src="/favicon.svg" alt="" width="24" height="24" />
            <span className="marca">Guia Acadêmico IA</span>
          </div>
          <details className="sobre">
            <summary>Sobre</summary>
            <div className="sobre-painel">
              <p className="subtitulo">
                Perguntas sobre normas acadêmicas, com resposta citando artigo e página, e recusa quando a norma não cobre.
              </p>
              <AvisoOficial />
              <AvisoPrivacidade />
              <p className="sobre-repo">
                Código e resultados da avaliação em{" "}
                <a href={URL_REPOSITORIO} target="_blank" rel="noopener noreferrer">
                  github.com/Limongi-lab/guia-academico-ia
                </a>
              </p>
            </div>
          </details>
        </div>
      </header>

      <main className="principal">
        <section className="conversa" aria-label="Conversa">
          {turnos.length === 0 && (
            <div className="palco" data-testid="palco">
              <div className="palco-robo">
                <Robo pose={poseCompanheiro} tamanho="grande" seguir />
              </div>
              <h1 className="palco-titulo">Qual dúvida sobre a graduação?</h1>
              <p className="palco-apoio">Respostas com artigo e página das normas oficiais.</p>
              <div className="exemplos">
                {EXEMPLOS[instituicao].slice(0, 3).map((exemplo) => (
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

        {turnos.length > 0 && (
          <aside className="companheiro" data-testid="companheiro">
            <Robo pose={poseCompanheiro} tamanho="grande" seguir />
          </aside>
        )}

        <div className="base-envio">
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
                  <span>{i.nome}</span>
                </label>
              ))}
            </fieldset>
            <label className="campo" htmlFor="pergunta">
              Sua pergunta
            </label>
            <textarea
              ref={campoRef}
              id="pergunta"
              rows={1}
              value={texto}
              maxLength={LIMITE_PERGUNTA + 50}
              onChange={(e) => setTexto(e.target.value)}
              onKeyDown={aoPressionarTecla}
              placeholder="Pergunte sobre prazos, notas, matrícula..."
            />
            <div className="acoes-envio">
              <span className={texto.length > LIMITE_PERGUNTA ? "contador excedido" : "contador"}>
                {texto.length}/{LIMITE_PERGUNTA}
              </span>
              <button
                type="submit"
                className="botao-enviar"
                disabled={!podeEnviar}
                aria-label={ocupado ? "Perguntando..." : "Perguntar"}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M5 12h14" />
                  <path d="m12 5 7 7-7 7" />
                </svg>
              </button>
            </div>
          </form>
          <p className="aviso-rodape">
            Projeto de portfólio, não oficial. As respostas podem conter erros e a pergunta é enviada ao Gemini (Google). Não escreva dados pessoais.
          </p>
        </div>
      </main>
    </div>
  );
}
