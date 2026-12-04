import pytest

from guia.reranking_http import ErroReranker, criar_reranker_http

CHAVE = "chave-falsa-do-teste-123"
TEXTOS = ["texto a", "texto b"]


def _erro(status, corpo):
    reranker = criar_reranker_http("m", api_key=CHAVE, enviar=lambda u, h, c: (status, corpo),
                                   dormir=lambda s: None)
    with pytest.raises(ErroReranker) as exc:
        reranker("p", TEXTOS)
    return str(exc.value)


def test_campo_error_como_texto_aparece_na_mensagem():
    erro = _erro(400, {"error": "model not found"})
    assert "400" in erro and "model not found" in erro


def test_campo_error_como_texto_junto_do_reason():
    erro = _erro(400, {"reason": "BAD_REQUEST", "error": "documents invalidos"})
    assert "BAD_REQUEST: documents invalidos" in erro


def test_campo_error_como_texto_nao_vaza_a_chave():
    erro = _erro(401, {"error": f"chave {CHAVE} invalida"})
    assert CHAVE not in erro and "***" in erro


def test_campo_error_como_objeto_continua_funcionando():
    assert "pedido invalido" in _erro(401, {"error": {"message": "pedido invalido"}})


def test_error_vazio_cai_na_mensagem_de_nivel_superior():
    assert "not enough balance" in _erro(403, {"error": "", "message": "not enough balance"})


def test_sem_nenhum_campo_conhecido_mostra_so_o_status():
    assert "Status HTTP 400" in _erro(400, {"outro": 1})
