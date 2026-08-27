# LAI Placar

Placar de vendas ao vivo para TV (inspirado no Ramp-Up): ranking por **grupos** (aba maior) e por **vendedores** (aba menor), **meta** e **tempo limite** no header, e o **momento da venda**: card com foto + valor + % da meta e a **música do YouTube escolhida pelo vendedor** tocando por 1:30 (configurável).

**Regra de ouro: quem coloca a métrica é a diretoria.** A campanha define o que conta (soma de valor ou contagem: vendas, agendamentos, ligações…), a meta geral, as metas por grupo/vendedor e o tempo limite. A TV só mostra.

## Rodar

```bash
docker compose up -d                 # Postgres em :5439
cd back && cp .env.example .env && bun install && bunx prisma migrate dev && bun run db:seed && bun run dev   # API :4100
cd front && bun install && bun run dev                                                                      # Front :5180
```

- TV: `http://localhost:5180/tv/<campaignId>` (botão **Ativar som** uma vez por TV: exigência do Chrome pra autoplay com áudio)
- Diretoria: `http://localhost:5180/admin` (senha = `ADMIN_TOKEN` do `.env`)

## Integração (encaixe no Connect)

Qualquer sistema lança a métrica com um POST (token por campanha, aba **Integração**):

```
POST /api/webhook/<webhookToken>
{ "sellerName": "Amanda" | "sellerExternalId": "<User.id do Connect>", "value": 120000, "label": "Nova venda", "externalId": "<dealId>" }
```

`externalId` = idempotência (mesmo negócio nunca conta duas vezes).

Preparado para virar módulo do Connect:
- `Company.externalId`, `Group.externalId` (Brand/Squad), `Seller.externalId` (User.id) já existem no schema.
- `registerEvent()` (`back/src/events.ts`) é a única porta de entrada de evento; `source: CONNECT` já previsto.
- `adminAuth` (`back/src/auth.ts`) é o único ponto de auth: trocar pelo auth do Connect.
- Socket: rooms `campaign:<id>`, eventos `board:changed` e `sale:new` (mesmo padrão de `agenda:changed`).
- Front é Vite + React 19 + Tailwind 4 + framer-motion + socket.io-client (igual ao Connect); a página `front/src/pages/tv` vira `/tv-placar`.

## Stack
Express 5 + Prisma 7 + socket.io (back) · Vite + React 19 + Tailwind 4 (front) · Postgres.
