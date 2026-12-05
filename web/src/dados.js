export const INSTITUICOES = [
  { id: "ufu", nome: "UFU" },
  { id: "uniube", nome: "UNIUBE" },
];

export const EXEMPLOS = {
  ufu: [
    "Qual o CRA mínimo para pedir exame de suficiência?",
    "Em quais situações o professor é obrigado a aplicar avaliação fora de época?",
    "Qual a nota mínima para ser aprovado numa disciplina da UFU?",
  ],
  uniube: [
    "Quais são as formas de ingresso previstas no Regimento Geral?",
    "Como funciona o trancamento de matrícula na UNIUBE?",
  ],
};

export const LIMITE_PERGUNTA = 500;

export const URL_REPOSITORIO = "https://github.com/Limongi-lab/guia-academico-ia";

export function urlDeFeedback({ pergunta, instituicao, recusou, citacoes }) {
  const fontes = (citacoes || []).map((c) => c.citacao).join("; ") || "nenhuma";
  const corpo = [
    "**Pergunta:** " + pergunta,
    "**Instituição:** " + instituicao,
    "**O sistema recusou:** " + (recusou ? "sim" : "não"),
    "**Fontes citadas:** " + fontes,
    "",
    "**O que estava errado ou faltando:**",
    "",
  ].join("\n");
  const parametros = new URLSearchParams({ title: "Feedback sobre uma resposta", body: corpo });
  return `${URL_REPOSITORIO}/issues/new?${parametros.toString()}`;
}
