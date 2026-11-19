# Fase 4 da atualização pós-jogo — o que está pronto e o que espera decisão

- **Data:** 19/11/2026. Branch `feature/fase-4`, a partir da `main` (c623f38).
- **Onde está:** pasta `../grimorio-fase-4` (worktree do mesmo repositório). A pasta `grimorio`
  continua como estava, com as alterações locais (`build/` apagado, `load-test/`, `stash@{0}`).
- **Nada foi publicado.** Os commits estão só no computador; falta o ok para o push.

## Pronto na branch

| Commit    | O quê                                                                                                   |
| --------- | ------------------------------------------------------------------------------------------------------- |
| `8cdbca1` | **4.1** Meus personagens: "Guardar na minha conta" para a ficha avulsa do navegador. Só o site.         |
| `d1220e1` | Créditos citam subclasses e equipamento "Do livro"; privacidade explica exportar/importar a ficha (.json). Data legal: 19/11/2026. |

Conferido em `8cdbca1` e `d1220e1`: `pnpm check` (781 testes), `format:check`, `build`, `size`.
**Não conferido:** o botão da 4.1 no navegador com conta (o bot roda o build sem contas) e
`test:api`/`bot`, que não foram rodados porque esta fase só mexeu no site e nos textos. Antes do push,
vale abrir `/personagens` logado, com e sem ficha avulsa, e olhar nos dois temas e em 320 px.

Como rodar nesta máquina (não há `pnpm` nem `corepack`): `npx -y pnpm@10.28.0 <comando>`.

## Decisões que faltam (suas)

1. **5.1 — onde a rolagem acontece.** Ver a seção abaixo. Sem resposta, o plano usa a opção A.
2. **5.3 — o que a visão geral mostra.** Ver a seção abaixo. Sem resposta, o plano usa os seis campos.
3. **Publicar:** a 4.1 e os textos podem subir sozinhos (só site). O 5.1 e o 5.3 mexem na API e no
   banco: o push só depois do seu ok, com a API subindo antes do site.

## 5.1 — Histórico de rolagens da mesa (grande: API e banco)

Hoje o histórico existe só no navegador (`features/dice/store.ts`, `RollEntry`). Não há tabela de
rolagens. O plano de escala (seção 2.4) previa `campaign_rolls` e `visibility`.

**Escolha A — o aparelho manda a rolagem pronta (sugerida).** Combina com a bandeja de dados
animada, que rola no navegador. O servidor confere que cada dado cabe no seu tipo e que o total
bate com a expressão; não decide o resultado. Quem quiser trapacear consegue, e isso fica dito na
tela e no ADR. É a mais simples e não mexe na bandeja.

**Escolha B — o servidor rola.** É o que o plano de escala escreveu ("ninguém rola de novo
escondido"). É mais justa para a mesa, mas a rolagem passa a esperar a rede, a bandeja precisa
animar com o resultado que volta, e cada rolagem vira um pedido (a mesa já gasta ~45% dos pedidos
com consultas; o teste de carga fechou o gargalo na CPU de 0,1 núcleo).

**O que é igual nas duas:**

- Tabela `campaign_rolls` (migração `0003_rolagens.sql`): `id` (uuid, vem do aparelho: reenvio não
  duplica), `campaign_id`, `author_id`, `character_id` (opcional), `label`, `expression`, `result`
  (JSONB com os dados e o total), `visibility` (`all` | `dm`), `created_at`. Índice
  `(campaign_id, created_at desc)`. Campos novos opcionais.
- `POST /api/v1/campaigns/:id/rolls` (membro da mesa; outra pessoa recebe 404; entra no limite de
  gravações por IP) e `GET /api/v1/campaigns/:id/rolls?after=…`.
- **Sem polling novo.** Pendurar `rolls` na consulta que a mesa já faz a cada 10 s (`/party`), só com
  o que é novo desde a última, para não aumentar a carga.
- Rolagem `dm` só aparece para a mestre e para quem rolou (conferido no servidor, dentro da consulta).
- Guardar as últimas 200 por mesa; apagar o resto na tarefa agendada (plano de escala, seção 3).
- Leitura tolerante: ignorar campo desconhecido, para a aba aberta numa versão antiga não quebrar
  (mesma cautela do 5.4).
- Tela: lista na página da campanha (`features/campaigns/CampaignPage.tsx`), com quem rolou, o
  rótulo, a expressão e o total; "só para a mestre" marcado. Texto em `lib/i18n/campaign.pt-BR.ts`.
- Mandar para a mesa: opção na bandeja/histórico ("mostrar à mesa"), desligada por padrão — não
  enviar nada sem a pessoa escolher (privacidade e carga).

**Testes:** unidade do contrato (`packages/shared`); integração (`campaigns.int.test.ts`): gravar,
reenviar o mesmo id (uma vez só), outra pessoa pedindo (404), rolagem `dm` invisível a jogador,
limite de 200; bot com dois contextos quando houver cenário de campanha com a API simulada.

**Antes do push:** `pnpm --filter @grimorio/api db:generate` e conferir o SQL em `apps/api/drizzle/`;
`pnpm db:up` e `pnpm test:api`; ADR-019 (decisão A ou B) e linha nova no README.

## 5.3 — Visão geral dos colegas (média)

O resumo da mesa já existe: `/party` devolve seis campos por personagem (nome, classe, nível, CA, PV
e condições), e a página da campanha já os mostra. Falta decidir o que "visão geral" acrescenta:

- **Só reorganizar o que há:** painel dentro da ficha da própria pessoa, com os colegas
  (PV/CA/condições) sem ir à página da campanha. Só site; nenhum campo novo sai do servidor.
- **Mais campos:** iniciativa, recursos, espaços de magia. Isso **muda a regra de privacidade**
  decidida em 22/10 (os outros jogadores veem só os seis campos) e o texto da página de privacidade.
  O teste de contrato de `/party` falha de propósito se um campo novo vazar. Só com a sua decisão.

Sugestão: a primeira, que respeita a regra atual. Ela carrega no clique, fora da `/ficha`.

## Ponto de atenção: orçamento da `/ficha`

119,99 de 120 kB. Só o texto novo de `pt-BR.ts` já subiu 0,01 kB. Toda função nova que apareça na
ficha precisa antes tirar algo dela (carregar no clique) ou rever o limite com justificativa. O 5.1
e o 5.3 foram pensados para ficar na página da campanha, fora da `/ficha`.

## Ordem sugerida para retomar

1. Abrir `/personagens` logado e conferir a 4.1; se estiver bom, pedir o push da 4.1 e dos textos.
2. Responder as decisões 1 e 2.
3. 5.1 (API antes, depois o site), depois 5.3.
