from __future__ import annotations

import argparse
import logging
import os

import uvicorn

from guia.api import criar_app
from guia.banco import conectar
from guia.embeddings import carregar_bge_m3, criar_embedder
from guia.llm_gemini import criar_llm_gemini
from guia.reranking import carregar_bge_reranker, criar_reranker
from guia.reranking_http import criar_reranker_http
from guia.servico import criar_responder, ler_configuracao


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--porta", type=int, default=8000)
    args = parser.parse_args()

    logging.basicConfig(level=logging.INFO)
    config = ler_configuracao(os.environ)

    llm = criar_llm_gemini(config.modelo_llm)
    embedder = criar_embedder(carregar_bge_m3())
    if config.reranker == "http":
        reranker = criar_reranker_http("baai/bge-reranker-v2-m3")
    else:
        reranker = criar_reranker(carregar_bge_reranker())

    reranker("aquecimento", ["texto"])

    responder = criar_responder(
        conectar,
        embedder,
        reranker,
        llm,
        k_candidatos=config.k_candidatos,
        k_recuperacao=config.k_recuperacao,
        max_artigos=config.max_artigos,
    )
    app = criar_app(
        responder,
        origens_cors=config.origens_cors,
        limite_por_minuto=config.limite_por_minuto,
        teto_diario_tokens=config.teto_diario_tokens,
        confiar_proxy=config.confiar_proxy,
    )
    uvicorn.run(app, host=args.host, port=args.porta)


if __name__ == "__main__":
    main()

