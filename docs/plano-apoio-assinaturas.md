# Plano: apoio por assinatura (Apoia.se) e recompensas no site

- **Data:** 01/12/2026. Status: **aprovado em 01/12/2026** (decisões na seção 9).
- **Escopo:** fazer o apoio mensal funcionar de ponta a ponta — cobrança, saber no site quem
  apoia e em qual nível, e as recompensas visuais. As ferramentas futuras (mesa digital,
  criação de bonecos…) ficam **fora**: daqui só sai o "portão" que um dia vai liberá-las.
- **Regra que não muda:** o site continua 100% grátis. Apoio só dá recompensa visual, nome no
  mural e acesso antecipado a ferramenta nova (que depois abre para todos).

## 1. Os níveis

| Nível | Valor/mês | Recompensas | Você recebe (−13%) |
| --- | --- | --- | --- |
| ✨ Truque (truque) | R$ 5 | Nome no Mural de Apoiadores · insígnia de apoiador | ~R$ 4,35 |
| 🎯 Mísseis Mágicos (1º círculo) | R$ 10 | Tudo do Truque · cores e estilos exclusivos para os dados | ~R$ 8,70 |
| 🔥 Bola de Fogo (3º círculo) | R$ 20 | Tudo acima · molduras de retrato e fundos de ficha · voto no que vem a seguir | ~R$ 17,40 |
| 🌟 Desejo (9º círculo) | R$ 50 | Tudo acima · acesso antecipado · nome em destaque nos créditos · sugerir o nome de um conjunto de dados | ~R$ 43,50 |

O nível no site sai do **valor pago no mês**, não do nome do nível no Apoia.se (a API não
devolve o nível): R$ 5–9,99 = Truque, 10–19,99 = Mísseis, 20–49,99 = Bola de Fogo, 50+ =
Desejo. Quem paga R$ 12 fica em Mísseis Mágicos. A conta mora numa função só
(`tierFromPaid`), com teste.

## 2. Por que o Apoia.se (e não um pagamento próprio)

| | Apoia.se | Pagamento próprio (Mercado Pago/Stripe) |
| --- | --- | --- |
| Taxa | 13% | ~5% (conferir a tabela atual) |
| Cartão e boleto, cobrança e nova tentativa | eles fazem | nós fazemos (webhooks, falhas, estorno, contestação) |
| Dados de pagamento | nunca passam pelo site | passam pelo nosso fluxo (mais LGPD e segurança) |
| Cancelamento e reembolso | política deles | nós atendemos |
| Saber quem apoia | API por e-mail (abaixo) | direto, por webhook |
| Trabalho | pequeno | grande (é um produto à parte) |

**Decisão sugerida:** Apoia.se agora. A troca por pagamento próprio só vale quando a taxa de 13%
pesar mais que o trabalho de manter cobrança, e o desenho abaixo deixa essa troca possível: a
"fonte" do apoio é uma peça só (`source = 'apoiase'`).

## 3. Como o site sabe quem apoia — a API do Apoia.se

Documentação oficial (versão 0.1): `GET https://api.apoia.se/backers/charges/<email>`, com os
cabeçalhos `x-api-key: <chave>` e `authorization: Bearer <segredo>`. Devolve:

- `isBacker`: o e-mail tem cadastro **e** cobrança gerada no mês atual;
- `isPaidThisMonth`: há cobrança **paga** no mês atual;
- `thisMonthPaidValue`: total pago no mês atual (inteiro; **conferir na primeira chamada real se
  é em reais ou centavos**).

Limites: **5.000 consultas por mês** e **5 por segundo** (acima disso, 429). Não há webhook: o
site pergunta. Cartão é cobrado no 1º dia útil do mês; boleto pode levar até 3 dias para
aparecer pago.

### 3.1 Qual e-mail

A consulta é só por e-mail. O site usa **o e-mail da conta Google** com que a pessoa entra
(verificado pelo Google). Assim ninguém consegue "vincular" o apoio de outra pessoa digitando o
e-mail dela. Se o e-mail do Apoia.se for outro, a tela explica: "use no Apoia.se o mesmo e-mail
da sua conta do Grimório". (Um segundo e-mail com código de confirmação exige mandar e-mail, que
o site não faz; fica para depois, se pedirem muito.)

Sem conta (ficha só no navegador) não há apoio vinculado — a página diz isso e leva ao login.

### 3.2 Quando consultar (dentro de 5.000 por mês)

- **Ao vincular:** botão "Já apoio — conferir" na página Apoie e nas Configurações. No máximo
  1 consulta a cada 10 minutos por conta.
- **Na virada do mês, sem tarefa agendada:** ao abrir o site, se o status guardado é de um mês
  anterior e já passou a carência (abaixo), a API consulta de novo — **uma vez por apoiador por
  mês**, no máximo 3 tentativas (boleto atrasado).
- **Depois de pago, não consulta mais no mês** (a própria documentação pede isso).
- **Contador global** no banco: ao chegar a 4.500 consultas no mês, só as do botão continuam, e
  o log avisa. Com 5.000 de limite, isso cobre com folga centenas de apoiadores.
- 429 ou Apoia.se fora do ar: mantém o último status até o fim da carência; nunca tira a
  recompensa por erro deles.

### 3.3 Carência

O apoio do mês M vale **até o dia 5 do mês M+1** (cobrança no 1º dia útil + até 3 dias do
boleto). Quem cancelou perde as recompensas depois do dia 5; o que já escolheu (cor de dado,
moldura) volta ao padrão sem quebrar nada.

## 4. O que muda no código

### 4.1 Banco (migração nova)

Tabela `supporters` (uma linha por conta que já vinculou):

| Coluna | Para quê |
| --- | --- |
| `user_id` (PK, FK users) | dono |
| `source` | `'apoiase'` (pagamento próprio no futuro) |
| `tier` | `truque` \| `misseis` \| `bola_de_fogo` \| `desejo` \| `null` |
| `paid_value_cents` | valor pago no mês, normalizado em centavos |
| `period` | mês do status (`2026-12`) |
| `valid_until` | fim da carência |
| `checked_at`, `check_attempts` | controle das consultas |
| `mural_name` | nome no mural (opcional, escolhido pela pessoa) |
| `show_in_mural`, `show_badge` | **desligados por padrão** (LGPD: aparecer é escolha) |

E `support_api_usage (period, count)` para o contador mensal. Ao excluir a conta, a linha sai
junto (como o resto da conta).

### 4.2 API (`apps/api/src/modules/support`)

- Porta `SupportSource` com `check(email)` e o adaptador `ApoiaseSource` (chave e segredo em
  `APOIASE_API_KEY` e `APOIASE_API_SECRET` no Render; nunca no site). Nos testes, uma fonte
  falsa.
- `POST /api/v1/me/support/check` — consulta agora (limite por conta + contador global).
- `GET /api/v1/me` passa a trazer `support: { tier, validUntil, showBadge, showInMural,
  muralName }` (campo novo opcional; aba antiga ignora).
- `PATCH /api/v1/me/support` — liga/desliga mural e insígnia, nome do mural.
- `GET /api/v1/supporters` — mural público: só quem ligou, só o nome do mural e o nível,
  guardado em cache por 10 min.
- Função `hasTier(user, 'desejo')` usada pelas rotas que um dia forem "acesso antecipado".
  Recompensa visual é conferida no site (burlar só muda a cor do próprio dado); o que for
  ferramenta nova é conferido **no servidor**.
- Regras puras (`tierFromPaid`, `validUntil`, "precisa consultar?") em `packages/shared`, com
  teste de unidade, para o site e a API usarem a mesma conta.

### 4.3 Site

- **Página Apoie (`/apoie`):** os quatro cartões com o círculo da magia (truque, 1, 3, 9),
  "Apoiar pelo Apoia.se" (já existe, por `VITE_SUPPORT_URL`), meta ligada ao custo real ("N
  apoiadores mantêm o servidor ligado"; número em variável `VITE_SUPPORT_GOAL`, atualizado à mão)
  e o Mural de Apoiadores (carrega no clique/rolagem, fora do JS inicial).
- **Caixa "Seu apoio"** (na Apoie e nas Configurações, com conta): status, nível, "vale até",
  botão "Já apoio — conferir", interruptores do mural e da insígnia, nome do mural. Explica o
  caso do e-mail diferente.
- **Insígnia:** no avatar do menu da conta e, se a pessoa deixar, ao lado do nome na mesa
  (campanha). Peça pequena, sem imagem nova pesada.
- **Recompensas por nível** (seção 5), cada uma carregando sob demanda — a `/ficha` está no
  teto (120 de 120 kB) e o CSS inicial em 14,95 de 15 kB: nada disso pode entrar no pedaço
  inicial nem no da ficha.

### 4.4 Textos legais

- **Termos:** apoio não é compra de serviço; recompensas são visuais e podem mudar; cobrança,
  cancelamento e reembolso seguem o Apoia.se; acesso antecipado não é promessa de prazo.
- **Privacidade:** para conferir o apoio, o site envia **o e-mail da conta** ao Apoia.se e
  guarda nível, valor do mês e datas; o mural mostra só o nome escolhido, e só se a pessoa
  ligar. Nova data de versão.
- Continua valendo a decisão #4 (revisão jurídica antes de abrir ao público).
- **Imposto:** o que entra pelo Apoia.se é renda sua (pessoa física). Vale perguntar a um
  contador como declarar (carnê-leão ou abrir MEI quando crescer). Fora do código.

## 5. Recompensas: quanto custa cada uma

| Recompensa | Nível | Trabalho | Observação |
| --- | --- | --- | --- |
| Nome no mural | Truque | pequeno | página Apoie + rota pública |
| Insígnia | Truque | pequeno | menu da conta e mesa |
| Cores/estilos dos dados | Mísseis | médio | temas da bandeja (`dice-tray.css`), arquivo à parte; botão flutuante está em 6,3 de 8 kB |
| Molduras de retrato e fundos de ficha | Bola de Fogo | médio/grande | CSS sob demanda; escolha guardada na conta (não no formato da ficha) |
| Voto no que vem a seguir | Bola de Fogo | **nenhum** | enquete no próprio Apoia.se (posts para apoiadores) ou no Discord |
| Nome em destaque nos créditos | Desejo | pequeno | lista dos créditos lê o mural (nível Desejo) |
| Sugerir nome de conjunto de dados | Desejo | **nenhum** | combinado pelo Apoia.se/Discord |
| Acesso antecipado | Desejo | pequeno agora | só o portão `hasTier`; nada de ferramenta neste plano |

Cada recompensa nova é algo para manter. Por isso a ordem abaixo começa pelo mural e pela
insígnia, como sugerido na pesquisa.

## 6. Fases

| Fase | O quê | Código? | Pode publicar sozinha? |
| --- | --- | --- | --- |
| **0** | Criar a campanha no Apoia.se com os 4 níveis e o texto; pedir a chave da API na Central de Suporte; `VITE_SUPPORT_PLATFORM`/`VITE_SUPPORT_URL` na Cloudflare | não | — |
| **1** | Página Apoie com os quatro cartões, a meta e o link; termos e privacidade novos | só site | sim |
| **2** | Vínculo: tabela, módulo `support`, `/me/support/check`, caixa "Seu apoio", carência, contador | API + banco | só depois do seu ok (API antes do site) |
| **3** | Mural de Apoiadores e insígnia | API + site | sim, depois da 2 |
| **4** | Cores e estilos dos dados | site | sim |
| **5** | Molduras de retrato e fundos de ficha | site (+ preferência na conta) | sim; exige abrir espaço no orçamento da ficha |
| **6** | Portão `hasTier` pronto para o primeiro acesso antecipado | API | quando existir a primeira ferramenta |

A fase 1 pode ir ao ar no mesmo dia em que a campanha for aprovada; as recompensas da fase 3 em
diante podem dizer "chegando" nos cartões até ficarem prontas.

## 7. Testes

- **Unidade (`packages/shared`):** `tierFromPaid` nas bordas (4,99 · 5 · 9,99 · 10 · 20 · 50),
  `validUntil` (dezembro → 5 de janeiro; mês com 1º dia útil numa segunda), "precisa consultar?".
- **Integração da API** com a fonte falsa: vincular pago; não apoiador; e-mail não encontrado;
  429 e erro mantêm o status até a carência; limite por conta; contador global para em 4.500;
  rota do mural só mostra quem ligou; outra conta não lê o status de ninguém (404); excluir a
  conta apaga a linha.
- **Bot:** cenário novo com a API simulada — Apoie mostra os níveis; "Já apoio" com resposta paga
  mostra o nível e a insígnia; recompensa some depois da carência; dois temas e 320 px.
- **Orçamentos:** JS inicial, CSS inicial e `/ficha` não sobem (tudo novo carrega sob demanda).
- **Primeira chamada real** (fase 2, com a chave): conferir a unidade de `thisMonthPaidValue` e
  o formato da resposta antes de ligar para todos.

## 8. Registro

- ADR novo "Apoio pelo Apoia.se" (próximo número livre): fonte, e-mail da conta, carência,
  orçamento de consultas e a regra "apoio nunca libera função".
- README (lista de ADRs), `docs/publicacao.md` (variáveis novas) e status do Projeto.

## 9. Decisões (01/12/2026)

1. **Plataforma:** Apoia.se, no **CPF** do Gustavo. O MEI dele (Treinamento em informática) não
   cobre a atividade, e o CNAE de portal/conteúdo (6319-4/00) não é permitido ao MEI. Rever com
   um contador quando o apoio passar de ~R$ 1.000–1.500 por mês (ME no Simples).
2. **E-mail:** só o da conta Google.
3. **Nível pelo valor pago:** sim.
4. **Carência:** até o dia 5 do mês seguinte.
5. **Mural e insígnia:** desligados por padrão; a insígnia pode aparecer para os colegas na mesa.
6. **Voto e nome de conjunto de dados:** no Discord (sem código no site).
7. **Nomes dos níveis:** magias (Truque · Mísseis Mágicos · Bola de Fogo · Desejo).
8. **Meta:** hoje o site roda em planos gratuitos, sem custo. Não há meta em número: a página
   diz que o apoio paga as melhorias de servidor conforme o site cresce. Quando houver custo
   real, entra a frase "N apoiadores mantêm o servidor" (`VITE_SUPPORT_GOAL`).
