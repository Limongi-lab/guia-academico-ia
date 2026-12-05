export function AvisoOficial() {
  return (
    <p className="aviso" role="note">
      Projeto de portfólio e <strong>não é um canal oficial</strong> da UFU nem da UNIUBE. As respostas podem conter
      erros: confira sempre o documento original antes de tomar qualquer decisão.
    </p>
  );
}

export function AvisoPrivacidade() {
  return (
    <p className="aviso aviso-privacidade" role="note">
      Privacidade: sua pergunta é enviada à API do Gemini (Google) e, quando ativado, a um serviço de reranking. No plano
      gratuito do Gemini, o Google pode usar o conteúdo para melhorar seus produtos. Não escreva dados pessoais.
    </p>
  );
}
