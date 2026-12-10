# ADR-019 — Apoio por assinatura ligado à conta (Apoia.se)

Data: 10/12/2026. Situação: aceito. Plano completo: [../plano-apoio-assinaturas.md](../plano-apoio-assinaturas.md).

## Decisão

- Quem cobra é o Apoia.se. O site só pergunta à API deles se o e-mail da conta tem apoio pago no mês.
- O e-mail consultado é sempre o da sessão (Google). Não há campo para digitar outro.
- O nível sai do valor pago: 5 Truque, 10 Mísseis Mágicos, 20 Bola de Fogo, 50 Desejo. Vale até o fim do dia 5 do mês seguinte (horário de Brasília).
- Poucas consultas (limite deles: 5.000 por mês): pelo botão, no máximo 1 a cada 10 minutos por conta; sozinho, só depois da carência de quem pagou no mês anterior, até 3 vezes (1 por dia), parando em 4.500 no mês.
- Falha do Apoia.se nunca tira o nível que ainda está na validade.
- Rotas próprias (`GET /api/v1/me/support`, `POST /api/v1/me/support/check`), em vez de um campo a mais na sessão: quem não usa o apoio não paga nada a cada página.
- Chave e segredo só no Render (`APOIASE_API_KEY`, `APOIASE_API_SECRET`). Sem eles, a caixa "Seu apoio" não aparece.

## Em aberto

- A documentação deles não diz a unidade de `thisMonthPaidValue`. O código lê em reais. No primeiro apoio real, conferir no log do Render a linha "apoiase: apoio confirmado": `paidCents` deve ser o valor pago vezes 100.
- Mural e insígnia (fase 3 do plano).
