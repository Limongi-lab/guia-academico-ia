from __future__ import annotations

from collections.abc import Callable, Mapping
from dataclasses import dataclass
from typing import Any

import psycopg

from guia.pipeline import perguntar


@dataclass(frozen=True)
class Configuracao:
    reranker: str
    modelo_llm: str
    k_candidatos: int
    k_recuperacao: int
    max_artigos: int
    origens_cors: tuple[str, ...]
    limite_por_minuto: int
    teto_diario_tokens: int | None
    confiar_proxy: bool


def _ler_inteiro_positivo(env: Mapping[str, str], nome: str, padrao: int) -> int:
    if nome not in env:
        return padrao
    bruto = env[nome]
    try:
        valor = int(bruto)
    except (ValueError, TypeError) as exc:
        raise ValueError(f"{nome} deve ser um inteiro positivo.") from exc
    if valor <= 0:
        raise ValueError(f"{nome} deve ser um inteiro positivo.")
    return valor


def ler_configuracao(env: Mapping[str, str]) -> Configuracao:
    reranker = env.get("GUIA_RERANKER", "local")
    if reranker not in ("local", "http"):
        raise ValueError(f"Valor inválido para GUIA_RERANKER: {reranker!r}.")

    modelo_llm = env.get("GUIA_MODELO_LLM", "gemini-3.5-flash-lite")

    k_candidatos = _ler_inteiro_positivo(env, "GUIA_K_CANDIDATOS", 30)
    k_recuperacao = _ler_inteiro_positivo(env, "GUIA_K_RECUPERACAO", 10)
    if k_recuperacao > k_candidatos:
        raise ValueError("GUIA_K_RECUPERACAO não pode ser maior que GUIA_K_CANDIDATOS.")

    max_artigos = _ler_inteiro_positivo(env, "GUIA_MAX_ARTIGOS", 3)
    limite_por_minuto = _ler_inteiro_positivo(env, "GUIA_LIMITE_POR_MINUTO", 10)

    teto_raw = env.get("GUIA_TETO_TOKENS", "")
    if teto_raw == "":
        teto_diario_tokens: int | None = None
    else:
        teto_diario_tokens = _ler_inteiro_positivo(env, "GUIA_TETO_TOKENS", 0)

    origens_raw = env.get("GUIA_ORIGENS_CORS", "")
    origens_cors = tuple(item.strip() for item in origens_raw.split(",") if item.strip())

    proxy_raw = env.get("GUIA_CONFIAR_PROXY", "").strip().lower()
    if proxy_raw in ("1", "true", "sim"):
        confiar_proxy = True
    elif proxy_raw in ("0", "false", "nao", "não", ""):
        confiar_proxy = False
    else:
        raise ValueError(f"Valor inválido para GUIA_CONFIAR_PROXY: {env.get('GUIA_CONFIAR_PROXY')!r}.")

    return Configuracao(
        reranker=reranker,
        modelo_llm=modelo_llm,
        k_candidatos=k_candidatos,
        k_recuperacao=k_recuperacao,
        max_artigos=max_artigos,
        origens_cors=origens_cors,
        limite_por_minuto=limite_por_minuto,
        teto_diario_tokens=teto_diario_tokens,
        confiar_proxy=confiar_proxy,
    )


def criar_responder(
    conexao_fn: Callable[[], Any],
    embedder: Any,
    reranker: Any,
    llm: Any,
    *,
    k_candidatos: int,
    k_recuperacao: int,
    max_artigos: int,
    perguntar_fn: Callable[..., dict[str, Any]] = perguntar,
) -> Callable[[str, str | None], dict[str, Any]]:
    conn: Any = None

    def responder(pergunta: str, instituicao: str | None) -> dict[str, Any]:
        nonlocal conn
        if conn is None or conn.closed:
            conn = conexao_fn()
        try:
            return perguntar_fn(
                conn,
                pergunta,
                embedder,
                reranker,
                llm,
                instituicao=instituicao,
                k_candidatos=k_candidatos,
                k_recuperacao=k_recuperacao,
                max_artigos=max_artigos,
            )
        except psycopg.OperationalError:
            conn.close()
            conn = conexao_fn()
            return perguntar_fn(
                conn,
                pergunta,
                embedder,
                reranker,
                llm,
                instituicao=instituicao,
                k_candidatos=k_candidatos,
                k_recuperacao=k_recuperacao,
                max_artigos=max_artigos,
            )

    return responder

