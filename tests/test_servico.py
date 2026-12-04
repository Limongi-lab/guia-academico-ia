import psycopg
import pytest

from guia.servico import Configuracao, criar_responder, ler_configuracao


def test_padroes_sem_nenhuma_variavel():
    c = ler_configuracao({})
    assert c == Configuracao(
        reranker="local", modelo_llm="gemini-3.5-flash-lite", k_candidatos=30, k_recuperacao=10,
        max_artigos=3, origens_cors=(), limite_por_minuto=10, teto_diario_tokens=None,
        confiar_proxy=False,
    )


def test_todas_as_variaveis_sao_lidas():
    c = ler_configuracao({
        "GUIA_RERANKER": "http", "GUIA_MODELO_LLM": "gemini-x", "GUIA_K_CANDIDATOS": "20",
        "GUIA_K_RECUPERACAO": "5", "GUIA_MAX_ARTIGOS": "4",
        "GUIA_ORIGENS_CORS": "https://a.example, https://b.example", "GUIA_LIMITE_POR_MINUTO": "6",
        "GUIA_TETO_TOKENS": "50000", "GUIA_CONFIAR_PROXY": "true",
    })
    assert c.reranker == "http" and c.modelo_llm == "gemini-x"
    assert (c.k_candidatos, c.k_recuperacao, c.max_artigos) == (20, 5, 4)
    assert c.origens_cors == ("https://a.example", "https://b.example")
    assert c.limite_por_minuto == 6 and c.teto_diario_tokens == 50000 and c.confiar_proxy is True


def test_origens_ignoram_espacos_e_itens_vazios():
    c = ler_configuracao({"GUIA_ORIGENS_CORS": " https://a.example ,, ,https://b.example,"})
    assert c.origens_cors == ("https://a.example", "https://b.example")


def test_origens_vazias_viram_tupla_vazia():
    assert ler_configuracao({"GUIA_ORIGENS_CORS": "  "}).origens_cors == ()


def test_teto_vazio_significa_sem_teto():
    assert ler_configuracao({"GUIA_TETO_TOKENS": ""}).teto_diario_tokens is None


@pytest.mark.parametrize("valor", ["1", "true", "TRUE", "sim", "Sim"])
def test_proxy_valores_verdadeiros(valor):
    assert ler_configuracao({"GUIA_CONFIAR_PROXY": valor}).confiar_proxy is True


@pytest.mark.parametrize("valor", ["0", "false", "False", "nao", "não", ""])
def test_proxy_valores_falsos(valor):
    assert ler_configuracao({"GUIA_CONFIAR_PROXY": valor}).confiar_proxy is False


def test_proxy_valor_desconhecido_e_erro():
    with pytest.raises(ValueError, match="GUIA_CONFIAR_PROXY"):
        ler_configuracao({"GUIA_CONFIAR_PROXY": "talvez"})


def test_reranker_desconhecido_e_erro():
    with pytest.raises(ValueError, match="GUIA_RERANKER"):
        ler_configuracao({"GUIA_RERANKER": "nuvem"})


@pytest.mark.parametrize("variavel", [
    "GUIA_K_CANDIDATOS", "GUIA_K_RECUPERACAO", "GUIA_MAX_ARTIGOS", "GUIA_LIMITE_POR_MINUTO",
    "GUIA_TETO_TOKENS",
])
@pytest.mark.parametrize("valor", ["abc", "0", "-3", "2.5"])
def test_inteiros_invalidos_citam_o_nome_da_variavel(variavel, valor):
    with pytest.raises(ValueError, match=variavel):
        ler_configuracao({variavel: valor})


def test_recuperacao_maior_que_o_pool_e_erro():
    with pytest.raises(ValueError, match="GUIA_K_RECUPERACAO"):
        ler_configuracao({"GUIA_K_CANDIDATOS": "10", "GUIA_K_RECUPERACAO": "11"})


def test_recuperacao_igual_ao_pool_e_aceita():
    c = ler_configuracao({"GUIA_K_CANDIDATOS": "10", "GUIA_K_RECUPERACAO": "10"})
    assert c.k_candidatos == c.k_recuperacao == 10


def test_configuracao_nao_aceita_chave_de_api():
    campos = set(Configuracao.__dataclass_fields__)
    assert not any("chave" in c or "key" in c for c in campos)


class Conexao:
    def __init__(self):
        self.closed = False
        self.fechadas = 0

    def close(self):
        self.closed = True
        self.fechadas += 1


class Fabrica:
    def __init__(self):
        self.conexoes = []

    def __call__(self):
        c = Conexao()
        self.conexoes.append(c)
        return c


class Perguntar:
    def __init__(self, *efeitos):
        self.efeitos = list(efeitos)
        self.chamadas = []

    def __call__(self, conn, pergunta, embedder, reranker, llm, **kw):
        self.chamadas.append((conn, pergunta, embedder, reranker, llm, kw))
        efeito = self.efeitos.pop(0) if len(self.efeitos) > 1 else self.efeitos[0]
        if isinstance(efeito, Exception):
            raise efeito
        return efeito


def _responder(perguntar, fabrica=None, **kw):
    fabrica = fabrica or Fabrica()
    args = {"k_candidatos": 30, "k_recuperacao": 10, "max_artigos": 3}
    args.update(kw)
    responder = criar_responder(fabrica, "EMB", "RER", "LLM", perguntar_fn=perguntar, **args)
    return responder, fabrica


def test_repassa_pergunta_instituicao_e_parametros_ao_pipeline():
    perguntar = Perguntar({"ok": 1})
    responder, fabrica = _responder(perguntar, k_candidatos=20, k_recuperacao=5, max_artigos=4)
    assert responder("Qual a nota?", "ufu") == {"ok": 1}
    conn, pergunta, emb, rer, llm, kw = perguntar.chamadas[0]
    assert conn is fabrica.conexoes[0]
    assert (pergunta, emb, rer, llm) == ("Qual a nota?", "EMB", "RER", "LLM")
    assert kw == {"instituicao": "ufu", "k_candidatos": 20, "k_recuperacao": 5, "max_artigos": 4}


def test_a_conexao_so_e_aberta_na_primeira_chamada():
    perguntar = Perguntar({"ok": 1})
    responder, fabrica = _responder(perguntar)
    assert fabrica.conexoes == []
    responder("p", "ufu")
    responder("p", "uniube")
    assert len(fabrica.conexoes) == 1
    assert perguntar.chamadas[0][0] is perguntar.chamadas[1][0]


def test_conexao_fechada_e_reaberta_antes_da_chamada():
    perguntar = Perguntar({"ok": 1})
    responder, fabrica = _responder(perguntar)
    responder("p", "ufu")
    fabrica.conexoes[0].closed = True
    responder("p", "ufu")
    assert len(fabrica.conexoes) == 2
    assert perguntar.chamadas[1][0] is fabrica.conexoes[1]


def test_erro_operacional_fecha_reabre_e_tenta_uma_vez_mais():
    perguntar = Perguntar(psycopg.OperationalError("conexao caiu"), {"ok": 1})
    responder, fabrica = _responder(perguntar)
    assert responder("p", "ufu") == {"ok": 1}
    assert len(fabrica.conexoes) == 2 and fabrica.conexoes[0].fechadas == 1
    assert len(perguntar.chamadas) == 2 and perguntar.chamadas[1][0] is fabrica.conexoes[1]


def test_erro_operacional_duas_vezes_propaga():
    perguntar = Perguntar(psycopg.OperationalError("conexao caiu"))
    responder, fabrica = _responder(perguntar)
    with pytest.raises(psycopg.OperationalError):
        responder("p", "ufu")
    assert len(perguntar.chamadas) == 2 and len(fabrica.conexoes) == 2


def test_outros_erros_propagam_sem_reabrir_a_conexao():
    perguntar = Perguntar(RuntimeError("bug"))
    responder, fabrica = _responder(perguntar)
    with pytest.raises(RuntimeError, match="bug"):
        responder("p", "ufu")
    assert len(perguntar.chamadas) == 1 and len(fabrica.conexoes) == 1
    assert fabrica.conexoes[0].fechadas == 0


def test_depois_de_reabrir_as_chamadas_seguintes_reusam_a_nova_conexao():
    perguntar = Perguntar(psycopg.OperationalError("x"), {"ok": 1})
    responder, fabrica = _responder(perguntar)
    responder("p", "ufu")
    responder("p", "ufu")
    assert len(fabrica.conexoes) == 2
