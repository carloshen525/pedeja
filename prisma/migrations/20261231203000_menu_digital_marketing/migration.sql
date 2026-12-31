-- Migration idempotente: pode ser reexecutada com segurança após uma falha parcial.
-- AlterTable: novos campos de produto (descrição e selos do cardápio digital)
ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "description" TEXT;
ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "is_best_seller" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "is_featured" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "is_new" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "is_promo" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE IF NOT EXISTS "cardapio_configuracoes" (
    "id" TEXT NOT NULL,
    "empresa_id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "logo_url" TEXT,
    "banner_url" TEXT,
    "favicon_url" TEXT,
    "description" TEXT,
    "whatsapp" TEXT,
    "address" TEXT,
    "opening_hours" TEXT,
    "primary_color" TEXT NOT NULL DEFAULT '#f97316',
    "secondary_color" TEXT NOT NULL DEFAULT '#f59e0b',
    "social_links" JSONB,
    "category_order" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "cardapio_configuracoes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "marketing_configs" (
    "id" TEXT NOT NULL,
    "empresa_id" TEXT NOT NULL,
    "meta_pixel_enabled" BOOLEAN NOT NULL DEFAULT false,
    "meta_pixel_id" TEXT,
    "meta_capi_enabled" BOOLEAN NOT NULL DEFAULT false,
    "meta_capi_access_token" TEXT,
    "gtm_id" TEXT,
    "ga4_measurement_id" TEXT,
    "google_ads_id" TEXT,
    "clarity_project_id" TEXT,
    "tiktok_pixel_id" TEXT,
    "linkedin_partner_id" TEXT,
    "require_consent" BOOLEAN NOT NULL DEFAULT true,
    "last_validated_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "marketing_configs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "cardapio_configuracoes_empresa_id_key" ON "cardapio_configuracoes"("empresa_id");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "cardapio_configuracoes_slug_key" ON "cardapio_configuracoes"("slug");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "marketing_configs_empresa_id_key" ON "marketing_configs"("empresa_id");

-- AddForeignKey (condicional para permitir reexecução idempotente)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'cardapio_configuracoes_empresa_id_fkey'
    ) THEN
        ALTER TABLE "cardapio_configuracoes"
            ADD CONSTRAINT "cardapio_configuracoes_empresa_id_fkey"
            FOREIGN KEY ("empresa_id") REFERENCES "companies"("id")
            ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'marketing_configs_empresa_id_fkey'
    ) THEN
        ALTER TABLE "marketing_configs"
            ADD CONSTRAINT "marketing_configs_empresa_id_fkey"
            FOREIGN KEY ("empresa_id") REFERENCES "companies"("id")
            ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

-- Configurações padrão do Cardápio Digital e Marketing para empresas existentes
INSERT INTO "cardapio_configuracoes" ("id", "empresa_id", "slug", "primary_color", "secondary_color", "category_order", "active", "created_at", "updated_at")
SELECT
    'menu_' || c."id",
    c."id",
    CASE WHEN c."id" = 'company_default' THEN 'meu-estabelecimento' ELSE 'empresa-' || lower(c."id") END,
    '#f97316',
    '#f59e0b',
    ARRAY[]::TEXT[],
    true,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
FROM "companies" c
ON CONFLICT ("empresa_id") DO NOTHING;

INSERT INTO "marketing_configs" ("id", "empresa_id", "require_consent", "created_at", "updated_at")
SELECT 'mkt_' || c."id", c."id", true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "companies" c
ON CONFLICT ("empresa_id") DO NOTHING;

-- Descrições dos produtos de exemplo (preserva descrições já cadastradas)
UPDATE "products"
SET "description" = CASE "code"
    WHEN 'L001' THEN 'Pão, hambúrguer artesanal 180g, queijo cheddar, alface, tomate e molho da casa.'
    WHEN 'L002' THEN 'Hambúrguer artesanal, queijo, alface, tomate, cebola roxa e maionese verde.'
    WHEN 'L003' THEN 'Hambúrguer artesanal, cheddar duplo, bacon crocante e molho barbecue.'
    WHEN 'L004' THEN 'Pão de forma na chapa com presunto e queijo derretido.'
    WHEN 'S001' THEN 'Massa leve recheada com frango desfiado e catupiry, empanada e crocante.'
    WHEN 'S002' THEN 'Pastel crocante recheado com carne moída temperada e azeitona.'
    WHEN 'S003' THEN 'Massa podre que derrete na boca com recheio cremoso de palmito.'
    WHEN 'S004' THEN 'Kibe assado no forno, recheado com carne temperada e hortelã.'
    WHEN 'B001' THEN 'Café especial espresso, encorpado e aromático, torra média.'
    WHEN 'B002' THEN 'Café expresso com leite vaporizado e crema cremosa.'
    WHEN 'B003' THEN 'Lata 350 ml bem gelada. Consulte os sabores disponíveis.'
    WHEN 'B004' THEN 'Suco natural de laranja espremido na hora, 400 ml.'
    WHEN 'B005' THEN 'Água mineral sem gás 500 ml, gelada.'
    WHEN 'D001' THEN 'Bolo fofinho em camadas com recheio cremoso, pote de 250 g.'
    WHEN 'D002' THEN 'Brigadeiro artesanal feito com chocolate nobre e granulado belga.'
    WHEN 'D003' THEN 'Pudim de leite condensado cremoso com calda de caramelo.'
    WHEN 'P001' THEN 'Pão francês fresquinho, casquinha crocante e miolo macio (unidade).'
    WHEN 'P002' THEN 'Pão de queijo mineiro assado, crocante por fora e elástico por dentro (unidade).'
    WHEN 'P003' THEN 'Croissant folhado recheado com presunto e queijo muçarela.'
    WHEN 'O001' THEN 'Café com leite, pão na chapa com manteiga e um pão de queijo.'
    ELSE "description"
END
WHERE "description" IS NULL
  AND "code" IN ('L001','L002','L003','L004','S001','S002','S003','S004','B001','B002','B003','B004','B005','D001','D002','D003','P001','P002','P003','O001');

-- Destaques iniciais do cardápio digital para a empresa padrão (coluna empresa_id)
UPDATE "products" SET "is_featured" = true, "is_best_seller" = true WHERE "empresa_id" = 'company_default' AND "code" = 'L001';
UPDATE "products" SET "is_promo" = true WHERE "empresa_id" = 'company_default' AND "code" = 'L003';
UPDATE "products" SET "is_best_seller" = true WHERE "empresa_id" = 'company_default' AND "code" = 'S001';
UPDATE "products" SET "is_featured" = true WHERE "empresa_id" = 'company_default' AND "code" = 'B004';
UPDATE "products" SET "is_new" = true WHERE "empresa_id" = 'company_default' AND "code" IN ('D001', 'P003');
UPDATE "products" SET "is_best_seller" = true WHERE "empresa_id" = 'company_default' AND "code" = 'P002';
UPDATE "products" SET "is_featured" = true, "is_promo" = true WHERE "empresa_id" = 'company_default' AND "code" = 'O001';
