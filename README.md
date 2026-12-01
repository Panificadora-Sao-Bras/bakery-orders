# bakery-orders — Pedidos da São Brás - Pães e Biscoitos

Sistema de gestão de pedidos de uma distribuidora de pães:

- **Painel web (admin):** clientes, produtos, usuários, pedidos, pagamentos, indicadores, exportação de planilha/mensagem para o cliente, importação de planilha e auditoria.
- **PWA mobile (entregador):** registra pedidos no momento da entrega.

As regras de negócio e as convenções do código estão em [CLAUDE.md](CLAUDE.md).

## Stack

| Parte                | Tecnologias                                                              |
| -------------------- | ------------------------------------------------------------------------ |
| `apps/api`           | NestJS, Prisma 7, PostgreSQL                                             |
| `apps/web`           | React, Vite, TanStack Router/Query, Shadcn UI, React Hook Form, Recharts |
| `packages/shared`    | Schemas Zod, tipos e enums compartilhados (`@orders/shared`)             |
| Monorepo             | pnpm workspaces + Turborepo                                              |

## Pré-requisitos

- Node 22+ (há um `.nvmrc`: `nvm use`)
- pnpm 10 (`corepack enable` já resolve)
- Docker (para o PostgreSQL local)

## Rodando localmente

```bash
# 1. Variáveis de ambiente (API e Prisma leem o .env da raiz)
cp .env.example .env

# 2. Banco PostgreSQL 16 (porta local 5433)
docker compose up -d

# 3. Dependências
pnpm install

# 4. Tabelas e dados iniciais
pnpm --filter api prisma migrate dev
pnpm --filter api prisma db seed   # cria o admin e os 4 produtos

# 5. Sobe tudo (shared em watch + API + web)
pnpm dev
```

- Web: http://localhost:5173 (faz proxy de `/api` para a API)
- API: http://localhost:3000/api (teste: `GET /api/ping`)

**Primeiro acesso:** login `admin`, senha `admin123` (valores de `SEED_ADMIN_*` no `.env`).
Troque a senha logo depois de entrar. A API avisa no log ao iniciar se alguém ainda usa uma senha padrão.

### Se a porta 3000 já estiver em uso

Outro processo está nela. Encerre-o ou mude `PORT` no `.env` (e o proxy em `apps/web/vite.config.ts`).

## Variáveis de ambiente

| Variável                                      | Para quê                                                                                          |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`                                | Conexão com o Postgres                                                                            |
| `JWT_SECRET`                                  | Assina os tokens. **Em produção precisa ter 32+ caracteres** (a API se recusa a iniciar). Gere com `openssl rand -hex 32` |
| `JWT_EXPIRES_IN`                              | Validade do token (padrão `12h`)                                                                  |
| `PORT`                                        | Porta da API (padrão `3000`)                                                                      |
| `WEB_ORIGIN`                                  | URL do site, liberada no CORS                                                                     |
| `SEED_ADMIN_NAME/LOGIN/PASSWORD`              | Só para o seed: criam o administrador principal                                                   |
| `POSTGRES_USER/PASSWORD/DB/PORT`              | Só para o `docker-compose.yml`                                                                    |

> Cuidado: se o `DATABASE_URL` do seu `.env` apontar para um banco de produção (Neon),
> comandos como `migrate dev`, `db seed` e testes que gravam dados vão agir **nele**.
> Para trabalhar local, use exatamente esta linha no `.env` (banco do `docker compose up -d`):
>
> ```env
> DATABASE_URL=postgresql://pedidos:pedidos@localhost:5433/pedidos_pao?schema=public
> ```
>
> Se quiser guardar a URL do Neon no mesmo arquivo, deixe-a comentada (`# DATABASE_URL=...`) e
> troque quando precisar. Nunca versione o `.env` (já está no `.gitignore`).

## Comandos úteis

```bash
pnpm dev                              # desenvolvimento (turbo)
pnpm build                            # build de tudo (shared antes dos apps)
pnpm lint                             # eslint em todos os pacotes
pnpm format                           # prettier

pnpm --filter api prisma migrate dev  # cria/aplica migrations (desenvolvimento)
pnpm --filter api prisma studio       # navegar no banco
pnpm --filter @orders/shared build    # recompila o pacote compartilhado
```

Depois de mudar o `schema.prisma`: rode `migrate dev` e o `prisma generate` acontece junto.

## Estrutura

```
apps/api/src/modules/<modulo>/   controller, service, dto, module
apps/web/src/routes/admin/       painel administrativo (desktop)
apps/web/src/routes/deliverer/   área do entregador (mobile-first, PWA)
apps/web/src/features/<area>/    componentes, hooks e queries por domínio
packages/shared/src/schemas/     schemas Zod usados pela API e pelo web
```

## Papéis

- **ADMIN:** acessa tudo (inclusive pagamentos, importação e auditoria).
- **DELIVERER (entregador):** cria e lista os próprios pedidos e consulta clientes/produtos ativos.

O administrador principal (login do seed) nunca pode ser desativado nem ter o papel alterado.

## Publicação (Render + Neon)

Produção usa **Neon** (PostgreSQL), um **Web Service** no Render para a API e um **Static Site** no Render para o web.

### API (Web Service)

- Build: `pnpm install --frozen-lockfile && pnpm --filter @orders/shared build && pnpm --filter api prisma generate && pnpm --filter api build`
- Start: `node apps/api/dist/main.js` (ajuste ao caminho gerado pelo seu build)
- Health Check Path: `/api/ping` (não consulta o banco, então não mantém o Neon acordado)
- Variáveis: `DATABASE_URL`, `JWT_SECRET` (32+ caracteres), `JWT_EXPIRES_IN`, `WEB_ORIGIN` (URL do site), `NODE_ENV=production`

### Site (Static Site)

- Build: `pnpm install --frozen-lockfile && pnpm --filter @orders/shared build && pnpm --filter web build`
- Publish directory: `apps/web/dist`
- Rewrites (nesta ordem): `/api/*` → `https://<url-da-api>/api/*` e depois `/*` → `/index.html`

### Migrations no banco de produção

**Aplique as migrations ANTES de publicar uma versão da API que dependa delas.** Use a conexão
direta do Neon (sem `-pooler`):

```bash
DATABASE_URL="<url direta do Neon>" pnpm --filter api prisma migrate deploy
```

Confira com `prisma migrate status`. Nunca use `migrate dev` nem `db seed` em produção sem querer.

### Acompanhar o deploy no GitHub

O workflow [.github/workflows/deploy.yml](.github/workflows/deploy.yml) roda lint e build a cada push na `main` e acompanha o deploy do Render. Para isso, configure em *Settings > Secrets and variables > Actions*:

- Secret `RENDER_API_KEY`
- Variables `RENDER_API_SERVICE_ID` e `RENDER_WEB_SERVICE_ID` (ids `srv-...`)

Sem isso os jobs de deploy só avisam e terminam, sem falhar.

### Planos gratuitos

- **Render:** a API "dorme" após um tempo sem uso; o primeiro acesso demora.
- **Neon:** o banco desliga sozinho quando ocioso e gasta horas de compute se ficar ligado. Use `/api/ping` (não `/api/health`) para monitorar. Só tem 6 h de histórico: faça backup (`pg_dump`) antes de mudanças grandes.

## Segurança e LGPD

- `helmet`, limite de tentativas de login por login (5/min, bloqueio de 5 min), token de 12 h, senha mínima de 10 caracteres.
- **Auditoria** (`/admin/audit`, só ADMIN): quem fez o quê e quando, sem dado pessoal.
- Por cliente (aba Gerência > Privacidade): exportar os dados e anonimizar (irreversível).
- Não guardamos CPF/CNPJ.
- Pendente fora do código: política de privacidade, bases legais, plano de incidentes (precisa de advogado/contador). O token ainda fica no `localStorage` (TODO: cookie httpOnly).

## Problemas comuns

| Sintoma                                                      | Causa provável                                                                                   |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------ |
| `EADDRINUSE :::3000`                                         | Outra coisa usa a porta 3000                                                                     |
| Login: `Cannot read properties of null (reading 'user')`     | O rewrite `/api/*` do site não existe ou está depois do `/*`                                     |
| `500 Internal server error` logo após publicar               | Migrations pendentes no banco (`prisma migrate status`)                                          |
| `500` ao registrar pagamento, depois de alguns segundos      | Timeout da transação (corrigido com `LEDGER_TX_OPTIONS`); veja o log do Render por `P2028`       |
| API recusa iniciar em produção                               | `JWT_SECRET` com menos de 32 caracteres ou valor padrão                                          |
| Muitas tentativas de login (429)                             | Aguarde 5 minutos                                                                                |
