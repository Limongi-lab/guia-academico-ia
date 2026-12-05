import { useState } from "react";

function partirResposta(texto) {
  return texto.split(/(\[\d+\])/g).filter((parte) => parte !== "");
}

export default function Resposta({ resultado }) {
  const [abertas, setAbertas] = useState({});

  function alternar(indice) {
    setAbertas((atual) => ({ ...atual, [indice]: !atual[indice] }));
  }

  const existentes = new Set(resultado.citacoes.map((c) => c.indice));

  return (
    <div className="resposta">
      <p className="resposta-texto">
        {partirResposta(resultado.resposta).map((parte, i) => {
          const m = /^\[(\d+)\]$/.exec(parte);
          if (m && existentes.has(Number(m[1]))) {
            const indice = Number(m[1]);
            return (
              <button
                key={i}
                type="button"
                className="marca-citacao"
                aria-expanded={Boolean(abertas[indice])}
                aria-label={`Ver fonte ${indice}`}
                onClick={() => alternar(indice)}
              >
                {indice}
              </button>
            );
          }
          return <span key={i}>{parte}</span>;
        })}
      </p>

      {resultado.citacoes.length > 0 && (
        <ol className="citacoes" aria-label="Fontes citadas">
          {resultado.citacoes.map((c) => (
            <li key={c.indice} className="citacao">
              <div className="citacao-topo">
                <span className="citacao-numero">{c.indice}</span>
                <div>
                  <strong>{c.citacao}</strong>
                  <div className="citacao-doc">{c.titulo_doc}</div>
                </div>
              </div>
              <div className="citacao-acoes">
                <button type="button" onClick={() => alternar(c.indice)} aria-expanded={Boolean(abertas[c.indice])}>
                  {abertas[c.indice] ? "Esconder texto do artigo" : "Ver texto do artigo"}
                </button>
                <a href={c.url} target="_blank" rel="noopener noreferrer">
                  Abrir documento original
                </a>
              </div>
              {abertas[c.indice] && (
                <pre className="citacao-texto">{c.texto || "Texto do artigo indisponível."}</pre>
              )}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
