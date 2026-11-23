-- Renames the whole schema from Portuguese to English WITHOUT losing data:
-- only RENAMEs (types, enum values, tables, columns, indexes, constraints).

-- Enum types and values
ALTER TYPE "Papel" RENAME TO "Role";
ALTER TYPE "Role" RENAME VALUE 'ENTREGADOR' TO 'DELIVERER';

ALTER TYPE "StatusEntrega" RENAME TO "DeliveryStatus";
ALTER TYPE "DeliveryStatus" RENAME VALUE 'PENDENTE' TO 'PENDING';
ALTER TYPE "DeliveryStatus" RENAME VALUE 'ENTREGUE' TO 'DELIVERED';
ALTER TYPE "DeliveryStatus" RENAME VALUE 'CANCELADO' TO 'CANCELED';

ALTER TYPE "StatusPagamento" RENAME TO "PaymentStatus";
ALTER TYPE "PaymentStatus" RENAME VALUE 'PENDENTE' TO 'PENDING';
ALTER TYPE "PaymentStatus" RENAME VALUE 'PAGO' TO 'PAID';

ALTER TYPE "FormaPagamento" RENAME TO "PaymentMethod";
ALTER TYPE "PaymentMethod" RENAME VALUE 'DINHEIRO' TO 'CASH';
ALTER TYPE "PaymentMethod" RENAME VALUE 'CARTAO' TO 'CARD';
ALTER TYPE "PaymentMethod" RENAME VALUE 'A_PRAZO' TO 'ON_CREDIT';

-- Tables
ALTER TABLE "usuarios" RENAME TO "users";
ALTER TABLE "clientes" RENAME TO "customers";
ALTER TABLE "produtos" RENAME TO "products";
ALTER TABLE "produto_precos" RENAME TO "product_prices";
ALTER TABLE "pedidos" RENAME TO "orders";
ALTER TABLE "pedido_itens" RENAME TO "order_items";

-- Columns
ALTER TABLE "users" RENAME COLUMN "nome" TO "name";
ALTER TABLE "users" RENAME COLUMN "senha_hash" TO "password_hash";
ALTER TABLE "users" RENAME COLUMN "papel" TO "role";
ALTER TABLE "users" RENAME COLUMN "ativo" TO "active";
ALTER TABLE "users" RENAME COLUMN "criado_em" TO "created_at";
ALTER TABLE "users" RENAME COLUMN "atualizado_em" TO "updated_at";

ALTER TABLE "customers" RENAME COLUMN "nome" TO "name";
ALTER TABLE "customers" RENAME COLUMN "documento" TO "document";
ALTER TABLE "customers" RENAME COLUMN "telefone" TO "phone";
ALTER TABLE "customers" RENAME COLUMN "endereco" TO "address";
ALTER TABLE "customers" RENAME COLUMN "observacoes" TO "notes";
ALTER TABLE "customers" RENAME COLUMN "ativo" TO "active";
ALTER TABLE "customers" RENAME COLUMN "criado_em" TO "created_at";
ALTER TABLE "customers" RENAME COLUMN "atualizado_em" TO "updated_at";

ALTER TABLE "products" RENAME COLUMN "nome" TO "name";
ALTER TABLE "products" RENAME COLUMN "descricao" TO "description";
ALTER TABLE "products" RENAME COLUMN "unidade" TO "unit";
ALTER TABLE "products" RENAME COLUMN "preco_atual_centavos" TO "current_price_cents";
ALTER TABLE "products" RENAME COLUMN "ativo" TO "active";
ALTER TABLE "products" RENAME COLUMN "criado_em" TO "created_at";
ALTER TABLE "products" RENAME COLUMN "atualizado_em" TO "updated_at";

ALTER TABLE "product_prices" RENAME COLUMN "produto_id" TO "product_id";
ALTER TABLE "product_prices" RENAME COLUMN "preco_centavos" TO "price_cents";
ALTER TABLE "product_prices" RENAME COLUMN "vigente_desde" TO "effective_from";
ALTER TABLE "product_prices" RENAME COLUMN "alterado_por_id" TO "changed_by_id";

ALTER TABLE "orders" RENAME COLUMN "cliente_id" TO "customer_id";
ALTER TABLE "orders" RENAME COLUMN "criado_por_id" TO "created_by_id";
ALTER TABLE "orders" RENAME COLUMN "data_entrega" TO "delivery_date";
ALTER TABLE "orders" RENAME COLUMN "status_entrega" TO "delivery_status";
ALTER TABLE "orders" RENAME COLUMN "status_pagamento" TO "payment_status";
ALTER TABLE "orders" RENAME COLUMN "forma_pagamento" TO "payment_method";
ALTER TABLE "orders" RENAME COLUMN "data_vencimento" TO "due_date";
ALTER TABLE "orders" RENAME COLUMN "pago_em" TO "paid_at";
ALTER TABLE "orders" RENAME COLUMN "total_centavos" TO "total_cents";
ALTER TABLE "orders" RENAME COLUMN "observacoes" TO "notes";
ALTER TABLE "orders" RENAME COLUMN "criado_em" TO "created_at";
ALTER TABLE "orders" RENAME COLUMN "atualizado_em" TO "updated_at";

ALTER TABLE "order_items" RENAME COLUMN "pedido_id" TO "order_id";
ALTER TABLE "order_items" RENAME COLUMN "produto_id" TO "product_id";
ALTER TABLE "order_items" RENAME COLUMN "quantidade" TO "quantity";
ALTER TABLE "order_items" RENAME COLUMN "preco_unitario_centavos" TO "unit_price_cents";

-- Primary keys
ALTER INDEX "usuarios_pkey" RENAME TO "users_pkey";
ALTER INDEX "clientes_pkey" RENAME TO "customers_pkey";
ALTER INDEX "produtos_pkey" RENAME TO "products_pkey";
ALTER INDEX "produto_precos_pkey" RENAME TO "product_prices_pkey";
ALTER INDEX "pedidos_pkey" RENAME TO "orders_pkey";
ALTER INDEX "pedido_itens_pkey" RENAME TO "order_items_pkey";

-- Unique / regular indexes
ALTER INDEX "usuarios_login_key" RENAME TO "users_login_key";
ALTER INDEX "clientes_documento_key" RENAME TO "customers_document_key";
ALTER INDEX "produtos_nome_key" RENAME TO "products_name_key";
ALTER INDEX "produto_precos_produto_id_vigente_desde_idx" RENAME TO "product_prices_product_id_effective_from_idx";
ALTER INDEX "pedidos_cliente_id_data_entrega_idx" RENAME TO "orders_customer_id_delivery_date_idx";
ALTER INDEX "pedidos_data_entrega_idx" RENAME TO "orders_delivery_date_idx";
ALTER INDEX "pedidos_status_pagamento_idx" RENAME TO "orders_payment_status_idx";

-- Foreign keys
ALTER TABLE "product_prices" RENAME CONSTRAINT "produto_precos_produto_id_fkey" TO "product_prices_product_id_fkey";
ALTER TABLE "product_prices" RENAME CONSTRAINT "produto_precos_alterado_por_id_fkey" TO "product_prices_changed_by_id_fkey";
ALTER TABLE "orders" RENAME CONSTRAINT "pedidos_cliente_id_fkey" TO "orders_customer_id_fkey";
ALTER TABLE "orders" RENAME CONSTRAINT "pedidos_criado_por_id_fkey" TO "orders_created_by_id_fkey";
ALTER TABLE "order_items" RENAME CONSTRAINT "pedido_itens_pedido_id_fkey" TO "order_items_order_id_fkey";
ALTER TABLE "order_items" RENAME CONSTRAINT "pedido_itens_produto_id_fkey" TO "order_items_product_id_fkey";
