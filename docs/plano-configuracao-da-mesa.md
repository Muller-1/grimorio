# Plano: tela de configuração da mesa

- **Data:** 19/11/2026. Só planejamento; nada daqui foi implementado.
- **Pedido:** ao criar a mesa, a mestre já vê uma tela com as opções possíveis. A **privacidade das
  fichas** é uma delas. Outras opções entram aqui, em ordem.
- **Tamanho:** grande (API, banco, regra de privacidade). O roteiro manda aprovar este plano antes
  de executar.

## Como fica

**Na criação** (`/campanhas`): hoje é só o campo de nome. Passa a ser um formulário curto, em
blocos, com tudo já preenchido com o padrão de hoje: quem só quer um nome clica em "Criar mesa" e
nada muda para ela. As opções estão recolhidas por bloco ("Privacidade das fichas", "Convite"…),
cada uma com uma frase dizendo o que faz.

**Depois de criada:** a mestre abre "Configurações da mesa" na página da campanha e muda o que
quiser. Os jogadores **veem** as regras da mesa (só leitura) e a tela de entrar por convite as
mostra antes de aceitar, junto com o aviso que já existe ("a mestre poderá ver…").

**Regra de ouro:** mesa sem configuração (todas as que existem hoje) se comporta **exatamente** como
hoje. Campo ausente = padrão atual.

## Opções

### Versão 1 (sugerida)

| Bloco                     | Opção                                                                 | Padrão (= hoje)                       |
| ------------------------- | --------------------------------------------------------------------- | ------------------------------------- |
| **Privacidade das fichas** | O que os outros jogadores veem de cada ficha (níveis abaixo)          | **Resumo** (6 campos)                 |
|                           | A mestre vê a ficha inteira, ou só o mesmo que os jogadores           | Ficha inteira                         |
| **Convite**               | Validade do link: 1, 7 ou 30 dias                                     | 7 dias                                |
|                           | Entrada aberta ou fechada (fechada: o link para de aceitar gente nova) | Aberta                                |
|                           | Máximo de jogadores (2 a 12)                                          | 12                                    |
| **Cura entre jogadores**  | Propostas de cura ligadas ou desligadas                               | Ligadas                               |
|                           | Validade da proposta (1 a 72 h) e máximo de pendentes por ficha (1 a 20) | 24 h e 10                           |
| **Rolagens da mesa** (5.1) | Histórico da mesa ligado ou desligado                                | Ligado                                |
|                           | Quem vê as rolagens por padrão: todos ou só a mestre                  | Todos                                 |
|                           | Permitir rolagem "só para a mestre"                                   | Sim                                   |
| **Edição**                | A mestre também edita seções da ficha (decisão aberta 5.2)            | **Não**                               |

**Níveis de privacidade das fichas** (o que os outros jogadores veem):

1. **Resumo** (padrão): nome, classe, nível, CA, PV, condições — os seis campos de hoje.
2. **Só o básico:** nome, classe e nível.
3. **PV em faixas:** como o resumo, mas os PV aparecem como "ileso / ferido / muito ferido /
   caído", sem números. (Costuma ser o que mesas querem para dar tensão.)
4. **Ficha aberta:** os jogadores leem a ficha inteira uns dos outros, sem editar. Muda a regra
   decidida em 22/10; por isso é uma escolha explícita da mestre, avisada a todos.

### Versões seguintes (ideias, em ordem de valor)

| # | Ideia | Observação |
|---|---|---|
| 2 | **Condições da mesa:** a mestre controla a rodada do combate para todos | Já está nos próximos passos; usa os eventos que existem. |
| 3 | **Regras da mesa** (P5 do Gabriel): PV por rolagem ou média, atributo acima de 20, modo livre no assistente | O ADR-017 já disse que as regras da casa ficam na criação de ficha/mesa. Mexe no motor; é a maior das ideias. |
| 4 | **Conteúdo permitido:** só o SRD, ou também o conteúdo "Do livro" (subclasses, equipamento) | Ajuda mesas que jogam só com o conteúdo aberto. |
| 5 | **Nível inicial e limites** (nível máximo, quantidade de fichas por jogador) | Simples; valida na hora de pôr a ficha na mesa. |
| 6 | **Privacidade por ficha:** cada jogadora pode esconder mais do que a mesa pede (nunca menos) | Respeita quem é dona da ficha. |
| 7 | **Descrição e capa da mesa**, nome editável, arquivar | `archivedAt` já existe na tabela. |
| 8 | **Transferir a mesa** para outra pessoa da mesa | Plano v2, 11.3: a campanha não some em silêncio. |
| 9 | **Avisos:** quem recebe aviso de proposta e de convite aceito | Só quando houver canal de aviso. |

## Como se constrói

1. **Contrato** (`packages/shared/src/campaign/settings.ts`): `CampaignSettingsSchema` com
   `schemaVersion`, todos os campos opcionais e `resolveSettings(raw)` que devolve os padrões. É o
   único lugar que conhece os padrões; API e site usam a mesma função.
2. **Banco:** migração `0003` com `campaigns.settings jsonb not null default '{}'`. Nenhuma linha
   antiga muda de comportamento.
3. **API:**
   - `POST /api/v1/campaigns` aceita `settings` opcional.
   - `GET /api/v1/campaigns/:id` devolve as configurações **resolvidas** a todos os membros.
   - `PATCH /api/v1/campaigns/:id/settings`: só a mestre; quem não é da mesa ou é jogador recebe
     404, como no resto. Valida e limita (ex.: 2–12 jogadores).
   - **A regra é aplicada no servidor**, nunca no site: `/party` monta o resumo conforme o nível
     (o campo que o nível não permite nem sai do servidor); o convite, o limite de jogadores, as
     propostas e as rolagens leem as configurações dentro da própria consulta.
4. **Site** (`features/campaigns`): um componente `CampaignSettingsForm` usado na criação e na
   edição, carregado sob demanda (não pesa na `/ficha`), textos em `lib/i18n/campaign.pt-BR.ts`.
   O resumo da mesa passa a aceitar campos ausentes.
5. **Documentos:** ADR-019, a página de privacidade (a mestre escolhe o que os outros veem) e o
   README.

### Cuidado de publicação (a lição do 5.4)

Hoje o contrato de `/party` exige os seis campos. Se a API passar a mandar menos campos para um
site antigo, a tela da mesa **quebra** em quem estiver com a aba aberta. Ordem obrigatória:

1. Publicar primeiro o **site** que aceita campos ausentes no resumo (sem mudar a API).
2. Depois a **API** com as configurações e a migração.
3. Só então a tela de configuração.

Campos novos sempre opcionais; a API antes do site só vale para mudança que o site antigo ignora.

### Testes

- Unidade: `resolveSettings` (vazio, parcial, valores fora do limite, campo desconhecido ignorado).
- Integração (API + Postgres): criar com e sem `settings`; `PATCH` por jogador, por quem não é da
  mesa e por mestre (404, 404, ok); **`/party` por nível** devolve exatamente os campos do nível
  (o teste de contrato de hoje vira um teste por nível); mesa antiga (sem `settings`) devolve os
  seis campos; entrada fechada e limite de jogadores recusam; cura desligada recusa proposta.
- Bot (quando houver cenário de campanha com a API simulada): criar mesa com um nível de
  privacidade e conferir o que o outro jogador vê.

## Decisões que faltam (suas)

1. **Níveis de privacidade:** os quatro acima estão bons? O padrão continua "Resumo"?
2. **A mestre ver só o resumo** deve ser uma opção, ou a mestre sempre vê a ficha inteira (como
   decidido em 22/10)?
3. **Versão 1:** entram todos os blocos da tabela, ou só Privacidade e Convite primeiro (menor e
   mais rápido de publicar)?
4. **Mudar depois:** se a mestre apertar a privacidade com a mesa em andamento, os jogadores
   recebem um aviso na tela da mesa (sugerido) ou a mudança vale em silêncio?
