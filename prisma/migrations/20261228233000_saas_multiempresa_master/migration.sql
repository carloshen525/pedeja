-- CreateEnum
CREATE TYPE "CompanyStatus" AS ENUM ('ACTIVE', 'BLOCKED');

-- CreateEnum
CREATE TYPE "SubscriptionStatus" AS ENUM ('ACTIVE', 'TRIAL', 'SUSPENDED', 'EXPIRED', 'CANCELED');

-- AlterEnum
ALTER TYPE "Role" ADD VALUE 'SUPER_ADMIN';

-- DropIndex
DROP INDEX "categories_name_key";

-- DropIndex
DROP INDEX "products_code_key";

-- AlterTable (nullable first; NOT NULL constraints are applied after backfill)
ALTER TABLE "categories" ADD COLUMN "empresa_id" TEXT;

ALTER TABLE "order_items" ADD COLUMN "empresa_id" TEXT;

ALTER TABLE "orders" ADD COLUMN "customer_id" TEXT,
ADD COLUMN "empresa_id" TEXT;

ALTER TABLE "products" ADD COLUMN "empresa_id" TEXT;

ALTER TABLE "users" ADD COLUMN "email" TEXT,
ADD COLUMN "empresa_id" TEXT,
ADD COLUMN "last_access_at" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "plans" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "monthly_price" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "max_users" INTEGER,
    "max_products" INTEGER,
    "features" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "plans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "companies" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "logo_url" TEXT,
    "responsible_name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "plan_id" TEXT,
    "status" "CompanyStatus" NOT NULL DEFAULT 'ACTIVE',
    "subscription_status" "SubscriptionStatus" NOT NULL DEFAULT 'TRIAL',
    "subscription_start_date" TIMESTAMP(3),
    "subscription_end_date" TIMESTAMP(3),
    "last_access_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "companies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "customers" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT,
    "email" TEXT,
    "notes" TEXT,
    "empresa_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "customers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" TEXT NOT NULL,
    "empresa_id" TEXT,
    "actor_user_id" TEXT,
    "actor_name" TEXT NOT NULL,
    "actor_email" TEXT,
    "action" TEXT NOT NULL,
    "entity_type" TEXT,
    "entity_id" TEXT,
    "description" TEXT,
    "metadata" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "platform_settings" (
    "id" TEXT NOT NULL,
    "platform_name" TEXT NOT NULL DEFAULT 'PedeJá',
    "logo_url" TEXT,
    "primary_color" TEXT NOT NULL DEFAULT '#f97316',
    "accent_color" TEXT NOT NULL DEFAULT '#f59e0b',
    "general_info" TEXT,
    "support_email" TEXT,
    "support_phone" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "platform_settings_pkey" PRIMARY KEY ("id")
);

-- Seed default SaaS plans
INSERT INTO "plans" ("id", "name", "description", "monthly_price", "max_users", "max_products", "features", "active", "created_at", "updated_at")
VALUES
    ('plan_basico', 'Básico', 'Para negócios que estão começando.', 99.90, 5, 50, ARRAY['Comandas em tempo real', 'Cozinha e caixa', 'Relatórios essenciais']::TEXT[], true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('plan_premium', 'Premium', 'Para estabelecimentos em crescimento.', 199.90, 15, 300, ARRAY['Tudo do Básico', 'Catálogo com imagens', 'Relatórios completos', 'Suporte prioritário']::TEXT[], true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('plan_enterprise', 'Enterprise', 'Operação avançada, sem limites de cadastro.', 399.90, NULL, NULL, ARRAY['Tudo do Premium', 'Usuários e produtos ilimitados', 'Atendimento dedicado']::TEXT[], true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

-- Create the default company that owns all existing data (multi-tenant backfill)
INSERT INTO "companies" ("id", "name", "responsible_name", "email", "phone", "plan_id", "status", "subscription_status", "subscription_start_date", "subscription_end_date", "created_at", "updated_at")
VALUES
    ('company_default', 'Meu Estabelecimento', 'Administrador', 'contato@pedeja.local', NULL, 'plan_premium', 'ACTIVE', 'ACTIVE', CURRENT_TIMESTAMP, TIMESTAMP '2099-12-31 23:59:59', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

-- Backfill existing tenant data into the default company
UPDATE "users" SET "empresa_id" = 'company_default' WHERE "empresa_id" IS NULL;
UPDATE "users" SET "email" = "username" || '@pedeja.local' WHERE "email" IS NULL;
UPDATE "categories" SET "empresa_id" = 'company_default' WHERE "empresa_id" IS NULL;
UPDATE "products" SET "empresa_id" = 'company_default' WHERE "empresa_id" IS NULL;
UPDATE "orders" SET "empresa_id" = 'company_default' WHERE "empresa_id" IS NULL;
UPDATE "order_items" SET "empresa_id" = COALESCE("empresa_id", 'company_default') WHERE "empresa_id" IS NULL;

ALTER TABLE "categories" ALTER COLUMN "empresa_id" SET NOT NULL;
ALTER TABLE "products" ALTER COLUMN "empresa_id" SET NOT NULL;
ALTER TABLE "orders" ALTER COLUMN "empresa_id" SET NOT NULL;
ALTER TABLE "order_items" ALTER COLUMN "empresa_id" SET NOT NULL;

-- Default platform settings
INSERT INTO "platform_settings" ("id", "platform_name", "primary_color", "accent_color", "general_info", "support_email", "support_phone", "created_at", "updated_at")
VALUES
    ('platform', 'PedeJá', '#f97316', '#f59e0b', 'Plataforma de comandas em tempo real para padarias, lanchonetes e restaurantes.', 'suporte@pedeja.local', NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

-- CreateIndex
CREATE UNIQUE INDEX "plans_name_key" ON "plans"("name");

-- CreateIndex
CREATE INDEX "companies_status_idx" ON "companies"("status");

-- CreateIndex
CREATE INDEX "companies_plan_id_idx" ON "companies"("plan_id");

-- CreateIndex
CREATE INDEX "companies_created_at_idx" ON "companies"("created_at");

-- CreateIndex
CREATE INDEX "customers_empresa_id_idx" ON "customers"("empresa_id");

-- CreateIndex
CREATE INDEX "customers_empresa_id_name_idx" ON "customers"("empresa_id", "name");

-- CreateIndex
CREATE INDEX "audit_logs_empresa_id_idx" ON "audit_logs"("empresa_id");

-- CreateIndex
CREATE INDEX "audit_logs_action_idx" ON "audit_logs"("action");

-- CreateIndex
CREATE INDEX "audit_logs_created_at_idx" ON "audit_logs"("created_at");

-- CreateIndex
CREATE INDEX "categories_empresa_id_idx" ON "categories"("empresa_id");

-- CreateIndex
CREATE UNIQUE INDEX "categories_empresa_id_name_key" ON "categories"("empresa_id", "name");

-- CreateIndex
CREATE INDEX "order_items_empresa_id_idx" ON "order_items"("empresa_id");

-- CreateIndex
CREATE INDEX "orders_empresa_id_status_idx" ON "orders"("empresa_id", "status");

-- CreateIndex
CREATE INDEX "orders_empresa_id_created_at_idx" ON "orders"("empresa_id", "created_at");

-- CreateIndex
CREATE INDEX "orders_empresa_id_closed_at_idx" ON "orders"("empresa_id", "closed_at");

-- CreateIndex
CREATE INDEX "products_empresa_id_idx" ON "products"("empresa_id");

-- CreateIndex
CREATE INDEX "products_empresa_id_active_idx" ON "products"("empresa_id", "active");

-- CreateIndex
CREATE UNIQUE INDEX "products_empresa_id_code_key" ON "products"("empresa_id", "code");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "users_empresa_id_idx" ON "users"("empresa_id");

-- CreateIndex
CREATE INDEX "users_role_idx" ON "users"("role");

-- AddForeignKey
ALTER TABLE "companies" ADD CONSTRAINT "companies_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "plans"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "categories" ADD CONSTRAINT "categories_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "products" ADD CONSTRAINT "products_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "customers" ADD CONSTRAINT "customers_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "companies"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actor_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
