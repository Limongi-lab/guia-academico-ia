import Carregando from "./Carregando.jsx";
import Recusa from "./Recusa.jsx";
import Resposta from "./Resposta.jsx";
import Robo from "./Robo.jsx";
import { INSTITUICOES, urlDeFeedback } from "./dados.js";
import { poseDoTurno } from "./poses.js";

function formatarSegundos(valor) {
  return `${valor.toFixed(1).replace(".", ",")} s`;
}

export default function Mensagem({ turno }) {
  const nomeInstituicao = INSTITUICOES.find((i) => i.id === turno.instituicao)?.nome ?? turno.instituicao;
  const { resultado, erro, carregando } = turno;
  const pose = poseDoTurno(turno);

  return (
    <article className="turno">
      <div className="balao balao-usuario">
        <span className="rotulo">{nomeInstituicao}</span>
        <p>{turno.pergunta}</p>
      </div>
      <div className="linha-sistema">
        <Robo pose={pose} tamanho="pequeno" />
        <div className="conteudo-sistema">
          {carregando && <Carregando />}
          {erro && (
            <div className="erro" role="alert">
              {erro}
            </div>
          )}
          {resultado && (resultado.recusou ? <Recusa /> : <Resposta resultado={resultado} />)}
          {resultado && (
            <footer className="rodape-resposta">
              <span>
                Busca {formatarSegundos(resultado.tempos.recuperacao_s)} · geração{" "}
                {formatarSegundos(resultado.tempos.geracao_s)}
                {resultado.tokens.entrada != null && ` · ${resultado.tokens.entrada + (resultado.tokens.saida ?? 0)} tokens`}
              </span>
              <a
                href={urlDeFeedback({
                  pergunta: turno.pergunta,
                  instituicao: turno.instituicao,
                  recusou: resultado.recusou,
                  citacoes: resultado.citacoes,
                })}
                target="_blank"
                rel="noopener noreferrer"
              >
                Reportar problema nesta resposta
              </a>
            </footer>
          )}
        </div>
      </div>
    </article>
  );
}
