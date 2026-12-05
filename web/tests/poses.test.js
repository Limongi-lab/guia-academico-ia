import { describe, expect, it } from "vitest";
import { POSES, ROTULOS_POSE, poseDoCompanheiro, poseDoTurno } from "../src/poses.js";

const resultado = (recusou) => ({
  resposta: "texto",
  recusou,
  motivo_recusa: null,
  citacoes: [],
  tempos: { recuperacao_s: 1, geracao_s: 1, total_s: 2 },
  tokens: { entrada: 1, saida: 1 },
});

const turno = (extra) => ({
  id: 1,
  pergunta: "p",
  instituicao: "ufu",
  carregando: false,
  resultado: null,
  erro: null,
  ...extra,
});

describe("POSES e ROTULOS_POSE", () => {
  it("define exatamente as seis poses esperadas", () => {
    expect([...POSES].sort()).toEqual(["acenando", "apontando", "erro", "ouvindo", "pensando", "recusando"]);
  });

  it("tem um rotulo nao vazio e distinto para cada pose", () => {
    const rotulos = POSES.map((p) => ROTULOS_POSE[p]);
    rotulos.forEach((r) => expect(typeof r === "string" && r.trim().length > 0).toBe(true));
    expect(new Set(rotulos).size).toBe(POSES.length);
  });

  it("usa os rotulos acordados", () => {
    expect(ROTULOS_POSE).toEqual({
      acenando: "Robô acenando",
      ouvindo: "Robô ouvindo",
      pensando: "Robô pensando",
      apontando: "Robô apontando para as fontes",
      recusando: "Robô sem encontrar a norma",
      erro: "Robô com problema",
    });
  });
});

describe("poseDoTurno", () => {
  it("pensando enquanto carrega", () => {
    expect(poseDoTurno(turno({ carregando: true }))).toBe("pensando");
  });

  it("erro quando houve erro", () => {
    expect(poseDoTurno(turno({ erro: "falhou" }))).toBe("erro");
  });

  it("recusando quando o sistema recusou", () => {
    expect(poseDoTurno(turno({ resultado: resultado(true) }))).toBe("recusando");
  });

  it("apontando quando respondeu com fontes", () => {
    expect(poseDoTurno(turno({ resultado: resultado(false) }))).toBe("apontando");
  });

  it("carregando tem prioridade sobre o resto", () => {
    expect(poseDoTurno(turno({ carregando: true, erro: "x", resultado: resultado(false) }))).toBe("pensando");
  });

  it("sempre devolve uma pose conhecida", () => {
    const casos = [
      turno({ carregando: true }),
      turno({ erro: "e" }),
      turno({ resultado: resultado(true) }),
      turno({ resultado: resultado(false) }),
      turno({}),
    ];
    casos.forEach((c) => expect(POSES).toContain(poseDoTurno(c)));
  });
});

describe("poseDoCompanheiro", () => {
  const ok = turno({ resultado: resultado(false) });
  const recusa = turno({ resultado: resultado(true) });
  const falha = turno({ erro: "x" });
  const espera = turno({ carregando: true });

  it.each([
    [[], false, "acenando"],
    [[], true, "ouvindo"],
    [[espera], false, "pensando"],
    [[espera], true, "pensando"],
    [[ok], false, "apontando"],
    [[ok], true, "ouvindo"],
    [[recusa], false, "recusando"],
    [[recusa], true, "ouvindo"],
    [[falha], false, "erro"],
    [[falha], true, "ouvindo"],
    [[recusa, ok], false, "apontando"],
    [[ok, recusa], false, "recusando"],
    [[ok, espera], true, "pensando"],
    [[espera, ok], false, "apontando"],
  ])("turnos %# digitando=%s -> %s", (turnos, digitando, esperado) => {
    expect(poseDoCompanheiro(turnos, digitando)).toBe(esperado);
  });
});
