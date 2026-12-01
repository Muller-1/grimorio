/**
 * Cria o formulário "Grimório — problemas e sugestões" no Google Forms, com uma planilha de
 * respostas, e mostra o link para pôr em VITE_REPORT_URL (docs/publicacao.md, seção 3).
 *
 * Como usar (uma vez só):
 *   1. https://script.google.com → Novo projeto → apague o que vier e cole este arquivo.
 *   2. Escolha a função criarFormulario e clique em Executar. Autorize com a sua conta
 *      (o Google avisa que o app não é verificado: Avançado → Acessar o projeto).
 *   3. Copie do "Registro de execução" a linha VITE_REPORT_URL.
 *
 * Rodar de novo cria OUTRO formulário; não apaga nem altera o anterior.
 */
function criarFormulario() {
  const form = FormApp.create('Grimório — problemas e sugestões');
  form
    .setDescription(
      'Achou algo que não funciona ou tem uma ideia para o Grimório? Conte aqui. ' +
        'A página e a versão do site já vêm preenchidas no fim. ' +
        'Não precisa entrar com conta do Google.',
    )
    .setCollectEmail(false)
    .setAllowResponseEdits(false)
    .setLimitOneResponsePerUser(false)
    .setShowLinkToRespondAgain(true)
    .setProgressBar(false)
    .setConfirmationMessage(
      'Recebido, obrigado! Cada relato é lido. Se deixou um e-mail, a resposta chega por lá.',
    );

  form
    .addMultipleChoiceItem()
    .setTitle('É um problema ou uma sugestão?')
    .setChoiceValues([
      'Problema (algo não funciona como deveria)',
      'Sugestão (ideia ou melhoria)',
      'Outro',
    ])
    .setRequired(true);

  form
    .addParagraphTextItem()
    .setTitle('Conte o que aconteceu ou qual é a ideia')
    .setHelpText(
      'Num problema: o que você fez, o que esperava e o que apareceu. ' +
        'Quanto mais detalhe (classe, nível, magia, botão…), mais rápido sai a correção.',
    )
    .setRequired(true);

  form
    .addTextItem()
    .setTitle('Aparelho e navegador')
    .setHelpText(
      'Ex.: celular Android com Chrome; computador com Firefox. Ajuda a repetir o problema.',
    );

  form
    .addTextItem()
    .setTitle('E-mail para resposta (opcional)')
    .setHelpText('Só se quiser resposta. Não aparece no site nem para outras pessoas.')
    .setValidation(
      FormApp.createTextValidation()
        .setHelpText('Digite um e-mail válido ou deixe em branco.')
        .requireTextIsEmail()
        .build(),
    );

  form.addSectionHeaderItem().setTitle('Preenchido pelo site').setHelpText('Não precisa mexer.');
  const pagina = form.addTextItem().setTitle('Página');
  const versao = form.addTextItem().setTitle('Versão do site');

  const planilha = SpreadsheetApp.create('Grimório — problemas e sugestões (respostas)');
  form.setDestination(FormApp.DestinationType.SPREADSHEET, planilha.getId());

  // Link já com os dois campos do fim preenchidos; o site troca {pagina} e {versao}.
  const link = form
    .createResponse()
    .withItemResponse(pagina.createResponse('PAGINA_AQUI'))
    .withItemResponse(versao.createResponse('VERSAO_AQUI'))
    .toPrefilledUrl()
    .replace('PAGINA_AQUI', '{pagina}')
    .replace('VERSAO_AQUI', '{versao}');

  Logger.log('Formulário (editar): ' + form.getEditUrl());
  Logger.log('Planilha de respostas: ' + planilha.getUrl());
  Logger.log('VITE_REPORT_URL=' + link);
}
