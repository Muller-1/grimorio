export const supportBoxPtBR = {
  title: 'Seu apoio',
  active: (tier: string) => `Seu nível: ${tier}`,
  until: (date: string) => `Vale até ${date}. Se o pagamento do mês entrar, renova sozinho.`,
  none: 'Já apoia pelo Apoia.se? Confira aqui para ligar o apoio à sua conta.',
  email: (email: string) =>
    `A conferência usa o e-mail desta conta (${email}). No Apoia.se, apoie com esse mesmo e-mail.`,
  check: 'Já apoio — conferir',
  checking: 'Conferindo…',
  tiers: {
    truque: 'Truque',
    misseis: 'Mísseis Mágicos',
    bola_de_fogo: 'Bola de Fogo',
    desejo: 'Desejo',
  },
  results: {
    active: 'Apoio confirmado. Muito obrigado!',
    not_found: 'Não encontramos apoio com o e-mail desta conta.',
    not_paid:
      'Achamos seu apoio, mas o pagamento deste mês ainda não entrou. Boleto pode levar 3 dias.',
    wait: 'Você conferiu há pouco. Tente de novo daqui a 10 minutos.',
    unavailable: 'Não deu para falar com o Apoia.se agora. Tente de novo mais tarde.',
  },
} as const;
