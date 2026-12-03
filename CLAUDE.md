# bakery-orders — Sistema de pedidos da distribuidora

Sistema de gestão de pedidos de uma distribuidora de pães. Painel web para o
administrador (financeiro) e PWA mobile para entregadores registrarem pedidos
no momento da entrega.

## Stack

- Monorepo: pnpm workspaces + Turborepo
- `apps/api`: NestJS + Prisma + PostgreSQL
- `apps/web`: React + Vite + TanStack Router + TanStack Query + Shadcn UI +
  React Hook Form + Zod + Recharts + vite-plugin-pwa
- `packages/shared`: schemas Zod, tipos e enums compartilhados entre api e web
- Banco: PostgreSQL 16 via `docker-compose.yml` (porta local 5433)

## Estrutura

```
apps/api/src/modules/<module>/   controller, service, dto, <module>.module.ts
apps/web/src/routes/admin/...    painel administrativo (desktop)
apps/web/src/routes/deliverer/   área do entregador (mobile-first, PWA)
apps/web/src/features/<feature>/ componentes, hooks e queries por domínio
packages/shared/src/schemas/     schemas Zod usados nos dois lados (pacote `@orders/shared`)
```

Módulos da API: auth, users, customers, products, orders, payments, reports.
Rotas da API: `/api/{auth,users,customers,products,orders,payments,reports}` (ex.: `PATCH /orders/:id/delivery`).

## Regras de domínio (não violar)

- Valores monetários SEMPRE em centavos (Int). Nunca float. Formatar só na UI.
- Preços têm histórico em `product_prices` (só inserção, nunca update/delete).
  Alterar preço = inserir novo registro + atualizar `products.current_price_cents`
  na mesma transação.
- `order_items.unit_price_cents` é copiado do preço vigente na criação
  do pedido e nunca é recalculado. O total do pedido é calculado no backend.
- Pedido tem dois status independentes: `delivery_status` (PENDING, DELIVERED,
  CANCELED) e `payment_status` (PENDING, PARTIAL, PAID), este derivado do que foi pago.
- Clientes, produtos e usuários não são excluídos: usar `active = false`.
- Quantidades em múltiplos de 0,5 (vende-se meia bolsa): `order_items.quantity` é Float (exato em meios);
  o subtotal da linha é `lineCents(qtd, preço)` (`@orders/shared`, arredonda para centavos). Na UI, `qty()`.
- Venda: à vista (CASH, PIX, CARD) ou ON_CREDIT (a prazo/fiado). Não existe data de vencimento (a coluna
  `due_date` foi removida): o que importa é o que está em aberto, ou seja, o que ainda não foi pago.
  Pagamentos quitam sempre do pedido mais antigo para o mais novo.
- Pagamentos parciais: dinheiro recebido vira um registro em `payments` (do cliente, só
  inserção; correção = estorno com `voided_at`, nunca update/delete). O valor é distribuído
  pelos pedidos em aberto do mais antigo ao mais novo (ou só entre `orderIds` escolhidos) em
  `payment_allocations`. `orders.paid_cents` é cache da soma das alocações não estornadas e é
  atualizado na MESMA transação; `payment_status` deriva dele (0 = PENDING, parcial = PARTIAL,
  total = PAID). Pagamento maior que o saldo em aberto é bloqueado (sem crédito de cliente).
  Pedido com pagamento não pode ser cancelado (estorne antes).
- Saldo anterior (dívida de antes do sistema): um pedido `type = OPENING_BALANCE` por cliente,
  sem itens, com total digitado pelo admin (única exceção à regra do total calculado no
  backend), `delivery_date` = data de referência. Recebe pagamentos como qualquer pedido e
  fica FORA do faturado.
- Administrador principal (login do seed, `SEED_ADMIN_LOGIN`, padrão `admin`): nunca pode ter o papel
  alterado nem ser desativado (API bloqueia; UI mostra o papel travado). Garante que sempre haja um admin.
- Papéis (`Role`): ADMIN acessa tudo. DELIVERER (entregador) só cria e lista os
  próprios pedidos e consulta clientes/produtos ativos.
- Datas de entrega são `date` (sem hora). Fuso: America/Maceio.
- Modo offline do PWA está fora do escopo por enquanto.

## Telas principais

- Produtos: listagem dos produtos (ativos por padrão, filtro para inativos) com
  preço atual; visível para ADMIN e DELIVERER (entregador). Detalhe do produto mostra o
  histórico de preços (só ADMIN altera preço).
- Clientes, usuários: CRUD no admin. A página do cliente tem seis abas (`?tab=`): Dashboard (indicadores,
  gráficos e resumo, `GET /customers/:id/insights`), Perfil (dados com botão Editar e Privacidade/LGPD),
  Pagamentos (pagamentos paginados e saldo), Pedidos (pedidos paginados com filtros), Exportação (resumo do período em PNG e texto de WhatsApp, só com o que é do cliente: nada de
  faturamento nem observações internas; `GET /reports/customer-statement`; `?tab=cliente`) e Importar (planilha).
- Pedidos: criação (admin e entregador), listagem com filtros, marcação de
  entrega e pagamento.
- Painel (`/admin`, única tela de indicadores: não existe mais a tela "Relatórios"): dashboard com filtro de
  período (padrão "Este mês"; "Tudo" (`all=true`) é o 1º botão e começa no 1º pedido/pagamento; depois 7 e 30 dias, Mês
  anterior; períodos > 92 dias agrupam o gráfico por mês) e clientes via API: cartões, gráfico por dia, "Pães vendidos" (quantidade e valor por produto cadastrado no período e nos clientes filtrados; `byProduct`), e a tabela "Maiores
  clientes" (paginada) com atalho "Exportar" que abre a aba de exportação do cliente já com o período do
  painel (`?tab=cliente&from=&to=`). A planilha (`GET /reports/export`, .xlsx no layout da planilha manual
  do admin: fonte Comfortaa 10, datas `21/abr./26`, colunas de quantidade por produto, pagamentos e Balanço)
  e a mensagem do cliente ("qtd - produto - preço", pagamentos e Total; mesma conta do Balanço) saem da aba
  de exportação da página do cliente. Os cartões "A receber" e
  "Clientes em débito" (nº de clientes com saldo em aberto) abrem a lista de clientes em débito (`GET /reports/receivables`, mesmas
  regras do dashboard) com botão de WhatsApp: link `wa.me` com a mensagem pronta
  (`apps/web/src/lib/whatsapp.ts`); o envio é manual pelo admin, sem API do WhatsApp.

- Importação de planilha (só ADMIN, dentro da aba "Importar" do cliente, travada nele: `POST
  /imports/spreadsheet/{preview,commit}`; o preview recebe `customerId`): lê o .xlsx/.csv no layout manual
  (uma aba = um cliente; se houver várias, escolhe-se a do cliente), mostra tudo numa tela de validação e só
  grava no `commit`, uma aba por vez, numa transação. Exceção consciente: `unit_price_cents` vem de faixas de preço
  deduzidas dos totais da planilha (editáveis na tela), não do preço vigente; o total continua calculado no
  backend e precisa bater com o revisado. Pedidos importados: REGULAR, DELIVERED, ON_CREDIT;
  pagamentos via `registerPayment` (do mais antigo ao mais novo); "Total Anterior" vira `OPENING_BALANCE` só
  se o cliente ainda não tiver um. Código em `apps/api/src/modules/imports/` e `apps/web/src/features/import/`.

- Importação de conversa do WhatsApp (só ADMIN, aba "Importar" do cliente, `apps/web/src/features/import/whatsapp/`):
  o admin escolhe a pasta exportada (.txt + mídias, formatos Android e iOS); a conversa é lida SÓ no navegador
  (nunca enviada ao servidor). Ele marca cada mensagem como pedido (produto + qtd em meios) ou pagamento,
  revisa (um pedido por dia, preço editável, começa no preço atual) e só então grava pelo MESMO
  `POST /imports/spreadsheet/commit` (sem endpoint novo). Pedidos: REGULAR, DELIVERED, ON_CREDIT.

## Definições financeiras (dashboard e exportação)

- Balanço do relatório do cliente (planilha): Total Pedidos = pedidos não cancelados do período (por `delivery_date`);
  Total Anterior = pedidos antes do período − pagamentos antes do período; Total Pago = pagamentos não
  estornados do período (`paid_on`); Total = Anterior + Pedidos − Pago (o que falta receber).

- Pedidos CANCELED ficam fora de todos os totais.
- Faturado = soma dos totais dos pedidos REGULAR com `delivery_date` no período (saldo anterior
  não é venda). Recebido = pagamentos não estornados com `paid_on` no período (dinheiro que
  entrou). A receber = saldo em aberto HOJE (total - pago, inclusive saldo anterior), sem filtro
  de período. Clientes em débito = quantos clientes têm saldo em aberto hoje.
- Marcar entrega e registrar/estornar pagamentos é só ADMIN. Entregador registra o pedido já
  como entregue e (à vista) pago, se for o caso (gera o pagamento automaticamente).

## Segurança e LGPD

- API: `helmet` (cabeçalhos), login com limite de tentativas POR LOGIN (5 por minuto, depois bloqueio de 5
  min; não é por IP porque atrás do proxy todos compartilham o mesmo), token JWT de 12h (`JWT_EXPIRES_IN`),
  `JWT_SECRET` com 32+ caracteres obrigatório em produção (a API recusa iniciar), senha nova com mínimo de 10
  (`LIMITS.passwordMin`) e aviso no log ao iniciar se alguém ainda usa uma senha padrão do projeto.
- Não guardamos CPF/CNPJ (removido: sem emissão de nota fiscal no sistema). Não volte a coletar dado pessoal
  sem necessidade (minimização).
- Auditoria (`audit_logs`, tela `/admin/audit`, só ADMIN): quem fez o quê e quando (login, clientes,
  usuários, pedidos, pagamentos, importação, exportações). Guarda ids, contagens e NOMES de campos, nunca
  dado pessoal. Nova ação sensível: chame `AuditService.log` no controller.
- LGPD por cliente (aba Perfil > Privacidade): `GET /customers/:id/personal-data` (cópia dos dados, JSON) e
  `POST /customers/:id/anonymize` (apaga nome, telefone, endereço e observações do cliente e as observações
  de seus pedidos e pagamentos; desativa; mantém valores). Exceção consciente à regra de pagamentos só de
  inserção: apenas texto livre é limpo, nunca valores. Irreversível.
- Token ainda no `localStorage` (TODO: cookie httpOnly).

## Interface

- Marca/nome do sistema em `apps/web/src/lib/brand.ts` (hoje "São Brás - Pães e Biscoitos"). Logo
  em SVG: `apps/web/public/logo.svg` (também é o favicon); recriação do rótulo da padaria
  (padeiro com chapéu, espigas), não um arquivo oficial: se houver o original, é só trocar.
- Paleta (tokens em `apps/web/src/index.css`) tirada do rótulo: verde `#2e7d32` (primária,
  inclusive no painel do login), dourado `#f2c233` (acento, usado no gráfico) sobre creme
  `#fbf8f1`. O vermelho do rótulo só aparece dentro do logo: não use vermelho como cor de
  marca; o `destructive` (#b42318) é reservado a erros/perigo.
- Admin: sidebar recolhível (drawer no mobile). Entregador: mobile-first com abas embaixo.

## Convenções

- **Idioma do código: inglês.** Todo código (variáveis, funções, classes, tipos, arquivos,
  pastas, rotas da API, tabelas/colunas, valores de enum, nomes de campos JSON, query params,
  chaves de query/localStorage, comentários) é escrito em inglês. O sistema continua em
  português para o usuário: strings visíveis (textos de UI, mensagens de erro e de validação,
  labels, toasts, planilhas) ficam em português com acentos. Só strings são exceção.
  - A base inteira já foi migrada para inglês (2026-11-23), inclusive o schema Prisma
    (migration `rename_to_english`, só renomeação, sem perda de dados) e o pacote
    `@orders/shared`.
  - Ao escrever código novo, siga o glossário já usado: User, Customer, Product,
    ProductPrice, Order, OrderItem; enums Role, DeliveryStatus, PaymentStatus, PaymentMethod.
  - Mudanças no schema Prisma e nas regras de domínio continuam exigindo confirmação do usuário.
  - Exceção consciente: nomes de infraestrutura (banco `pedidos_pao`, usuário e container do
    Postgres no `docker-compose.yml`) seguem em português para não recriar o banco.
- Banco em snake_case (via `@map`), TypeScript em camelCase.
- Validação de entrada com schemas de `packages/shared` (nestjs-zod na API).
- Rotas protegidas com guard JWT + `@Roles()`.
- Texto livre tem limite curto e único em `LIMITS` (`packages/shared/src/schemas/limits.ts`): a API valida
  com ele (zod) e a UI usa o mesmo valor em `maxLength` + `<CharCount>` nos campos longos. Todo campo de
  texto novo deve entrar lá.
- Listas com paginação: pedidos no servidor (`page`/`pageSize`); o resto no cliente com `usePaged`
  (`apps/web/src/lib/use-paged.ts`) + `<Pagination>`. Padrão: 15 por página em telas inteiras, 8 em cards e
  diálogos, 10 nas listas do entregador (celular). Toda lista nova que possa crescer deve paginar.
- Toda tabela de dados tem ordenação clicável no cabeçalho (`<SortHeader>` em `components/ui/sort-header.tsx`).
  Listas no cliente: `useSort` + `useSorted` (`apps/web/src/lib/use-sort.ts`), antes do `usePaged` (passe `resetKey`
  na chave do `usePaged`). Listas paginadas no servidor (pedidos, auditoria): parâmetros `sortBy`/`sortDir` validados com
  whitelist no schema de `packages/shared`. Painel > "Maiores clientes" abre ordenado por "A receber hoje" (maior primeiro).
  Fora da regra: tabelas de revisão das importações e itens de um pedido (a ordem delas é a do conteúdo).

## Comandos

```
cp .env.example .env               # primeira vez (API e Prisma leem o .env da raiz)
docker compose up -d               # sobe o Postgres
pnpm install
pnpm --filter api prisma migrate dev
pnpm --filter api prisma db seed   # cria admin inicial (SEED_ADMIN_*) e os 4 produtos com preços reais
pnpm dev                           # shared (watch) + api (:3000) + web (:5173) via turbo
pnpm build                         # build de tudo (shared antes dos apps)
pnpm lint                          # eslint em todos os pacotes
pnpm format                        # prettier
```

- API sob prefixo `/api` (ex.: `GET /api/health`; para pingar/monitorar use `GET /api/ping`, que não consulta o
  banco: o `/health` acorda o Neon, que desliga sozinho quando ocioso e gasta horas de compute se ficar ligado); a web faz proxy de `/api` para `:3000`.
- `packages/shared` é compilado com tsup; `pnpm dev` já o mantém em watch.
- Prisma 7: a URL do banco fica em `apps/api/prisma.config.ts` (lê o `.env` da raiz) e o `PrismaClient` usa `@prisma/adapter-pg` (ver `prisma.service.ts` e `seed.ts`).
