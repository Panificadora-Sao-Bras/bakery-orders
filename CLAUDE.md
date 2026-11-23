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
apps/api/src/modules/<modulo>/   controller, service, dto, <modulo>.module.ts
apps/web/src/routes/admin/...    painel administrativo (desktop)
apps/web/src/routes/entregador/  área do entregador (mobile-first, PWA)
apps/web/src/features/<feature>/ componentes, hooks e queries por domínio
packages/shared/src/schemas/     schemas Zod usados nos dois lados
```

Módulos da API: auth, usuarios, clientes, produtos, pedidos, relatorios.

## Regras de domínio (não violar)

- Valores monetários SEMPRE em centavos (Int). Nunca float. Formatar só na UI.
- Preços têm histórico em `produto_precos` (só inserção, nunca update/delete).
  Alterar preço = inserir novo registro + atualizar `produtos.preco_atual_centavos`
  na mesma transação.
- `pedido_itens.preco_unitario_centavos` é copiado do preço vigente na criação
  do pedido e nunca é recalculado. O total do pedido é calculado no backend.
- Pedido tem dois status independentes: `status_entrega` e `status_pagamento`.
- Clientes, produtos e usuários não são excluídos: usar `ativo = false`.
- Pagamento: à vista (DINHEIRO, PIX, CARTAO) ou A_PRAZO com `data_vencimento`.
  Dashboard distingue faturado, recebido e a receber.
- Papéis: ADMIN acessa tudo. ENTREGADOR só cria e lista os próprios pedidos e
  consulta clientes/produtos ativos.
- Datas de entrega são `date` (sem hora). Fuso: America/Maceio.
- Modo offline do PWA está fora do escopo por enquanto.

## Telas principais

- Produtos: listagem dos produtos (ativos por padrão, filtro para inativos) com
  preço atual; visível para ADMIN e ENTREGADOR. Detalhe do produto mostra o
  histórico de preços (só ADMIN altera preço).
- Clientes, usuários: CRUD no admin.
- Pedidos: criação (admin e entregador), listagem com filtros, marcação de
  entrega e pagamento.
- Relatórios: exportação .xlsx por cliente e período; dashboard com filtro de
  clientes e período (faturado, recebido, a receber).

## Definições financeiras (dashboard e exportação)

- Pedidos CANCELADOS ficam fora de todos os totais.
- Faturado = soma dos totais com `data_entrega` no período; Recebido = parte do faturado
  com `status_pagamento = PAGO`; A receber = faturado - recebido; Vencido = A_PRAZO
  pendente com `data_vencimento` anterior a hoje (America/Maceio).
- Marcar entrega/pagamento é só ADMIN. Entregador registra o pedido já como entregue
  e (à vista) pago, se for o caso.

## Interface

- Marca/nome do sistema em `apps/web/src/lib/brand.ts` (hoje "Fornada"); paleta verde
  (#177354) em `apps/web/src/index.css`, inspirada no Avaliação Docente.
- Admin: sidebar recolhível (drawer no mobile). Entregador: mobile-first com abas embaixo.

## Convenções

- **Idioma do código: inglês.** Todo trecho de código novo ou alterado (variáveis, funções,
  classes, tipos, arquivos, pastas, rotas da API, tabelas/colunas, nomes de campos, chaves de
  query, comentários) deve estar em inglês. O sistema continua em português para o usuário:
  strings visíveis (textos de UI, mensagens de erro e de validação, labels, toasts, e-mails,
  planilhas) ficam em português com acentos. Só strings são exceção.
  - Vale a partir de 2026-11-23. O código existente ainda está em português (módulos, rotas,
    schema Prisma, `packages/shared`): não renomeie em massa nem de passagem. Ao tocar em um
    trecho antigo, siga o novo padrão só no que for novo/alterado e mantenha a consistência
    local; a migração do legado é uma tarefa separada, combinada com o usuário.
  - Valores de enum e nomes de tabelas/colunas já existentes no schema Prisma não mudam sem
    perguntar (regra do schema como fonte da verdade).
- Banco em snake_case (via `@map`), TypeScript em camelCase.
- Validação de entrada com schemas de `packages/shared` (nestjs-zod na API).
- Rotas protegidas com guard JWT + `@Roles()`.

## Comandos

```
cp .env.example .env               # primeira vez (API e Prisma leem o .env da raiz)
docker compose up -d               # sobe o Postgres
pnpm install
pnpm --filter api prisma migrate dev
pnpm --filter api prisma db seed   # cria admin inicial (SEED_ADMIN_*) e 5 produtos de exemplo
pnpm dev                           # shared (watch) + api (:3000) + web (:5173) via turbo
pnpm build                         # build de tudo (shared antes dos apps)
pnpm lint                          # eslint em todos os pacotes
pnpm format                        # prettier
```

- API sob prefixo `/api` (ex.: `GET /api/health`); a web faz proxy de `/api` para `:3000`.
- `packages/shared` é compilado com tsup; `pnpm dev` já o mantém em watch.
- Prisma fixado na 6.x (o schema usa `url = env(...)` no datasource).
