export const POSES = ["acenando", "ouvindo", "pensando", "apontando", "recusando", "erro"];
export const ROTULOS_POSE = {
  acenando: "Robô acenando",
  ouvindo: "Robô ouvindo",
  pensando: "Robô pensando",
  apontando: "Robô apontando para as fontes",
  recusando: "Robô sem encontrar a norma",
  erro: "Robô com problema",
};
export function poseDoTurno(turno) {
  if (turno.carregando) return "pensando";
  if (turno.erro) return "erro";
  if (turno.resultado) return turno.resultado.recusou ? "recusando" : "apontando";
  return "acenando";
}
