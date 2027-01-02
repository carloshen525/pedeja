-- Migration idempotente: Marketing Inteligente (WhatsApp/Evolution, campanhas e rastreamento)
-- Pode ser reexecutada com seguranca apos uma falha parcial.

-- Enums
DO $$ BEGIN
    CREATE TYPE "WhatsAppInstanceStatus" AS ENUM ('CONNECTED', 'CONNECTING', 'DISCONNECTED', 'ERROR');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE "WhatsAppMessageDirection" AS ENUM ('INBOUND', 'OUTBOUND');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE "WhatsAppMessageStatus" AS ENUM ('PENDING', 'SENT', 'DELIVERED', 'READ', 'RECEIVED', 'FAILED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE "CampaignStatus" AS ENUM ('DRAFT', 'ACTIVE', 'PAUSED', 'FINISHED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE "CampaignSegment" AS ENUM ('ALL', 'INACTIVE', 'FREQUENT', 'VIP', 'NO_PURCHASE_DAYS', 'NEW');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE "CampaignRecipientStatus" AS ENUM ('PENDING', 'SCHEDULED', 'SENDING', 'SENT', 'DELIVERED', 'READ', 'FAILED', 'SKIPPED', 'CANCELED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE "CampaignEventType" AS ENUM ('MESSAGE_SENT', 'MESSAGE_DELIVERED', 'MESSAGE_READ', 'MESSAGE_FAILED', 'MESSAGE_SKIPPED', 'LINK_CLICK', 'MENU_OPEN', 'PRODUCT_VIEW', 'MENU_ENGAGEMENT', 'WHATSAPP_CLICK', 'REPLY_RECEIVED', 'ORDER_PLACED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Marketing config: controle de frequencia e janela de atribuicao
ALTER TABLE "marketing_configs" ADD COLUMN IF NOT EXISTS "campaign_min_interval_days" INTEGER NOT NULL DEFAULT 7;
ALTER TABLE "marketing_configs" ADD COLUMN IF NOT EXISTS "attribution_window_days" INTEGER NOT NULL DEFAULT 7;

-- Orders: atribuicao de campanha
ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "campanha_id" TEXT;
ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "campanha_contato_id" TEXT;

-- WhatsApp instances
CREATE TABLE IF NOT EXISTS "whatsapp_instances" (
    "id" TEXT NOT NULL,
    "empresa_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "instance_name" TEXT NOT NULL,
    "server_url" TEXT,
    "api_key" TEXT,
    "webhook_token" TEXT NOT NULL,
    "status" "WhatsAppInstanceStatus" NOT NULL DEFAULT 'DISCONNECTED',
    "qr_code" TEXT,
    "phone_number" TEXT,
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    "last_sync_at" TIMESTAMP(3),
    "last_connected_at" TIMESTAMP(3),
    "last_error" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "whatsapp_instances_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "whatsapp_instances_instance_name_key" ON "whatsapp_instances"("instance_name");
CREATE UNIQUE INDEX IF NOT EXISTS "whatsapp_instances_webhook_token_key" ON "whatsapp_instances"("webhook_token");
CREATE INDEX IF NOT EXISTS "whatsapp_instances_empresa_id_idx" ON "whatsapp_instances"("empresa_id");
CREATE INDEX IF NOT EXISTS "whatsapp_instances_empresa_id_status_idx" ON "whatsapp_instances"("empresa_id", "status");

-- WhatsApp contacts (base unificada de clientes)
CREATE TABLE IF NOT EXISTS "whatsapp_contacts" (
    "id" TEXT NOT NULL,
    "empresa_id" TEXT NOT NULL,
    "customer_id" TEXT,
    "instance_id" TEXT,
    "remote_jid" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "name" TEXT,
    "push_name" TEXT,
    "profile_picture_url" TEXT,
    "is_saved" BOOLEAN NOT NULL DEFAULT false,
    "is_group" BOOLEAN NOT NULL DEFAULT false,
    "from_whatsapp" BOOLEAN NOT NULL DEFAULT true,
    "has_conversation" BOOLEAN NOT NULL DEFAULT false,
    "last_message_at" TIMESTAMP(3),
    "last_message_preview" TEXT,
    "last_message_from_me" BOOLEAN,
    "tracking_token" TEXT NOT NULL,
    "total_orders" INTEGER NOT NULL DEFAULT 0,
    "total_spent" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "last_order_at" TIMESTAMP(3),
    "last_order_value" DECIMAL(10,2),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "whatsapp_contacts_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "whatsapp_contacts_empresa_id_phone_key" ON "whatsapp_contacts"("empresa_id", "phone");
CREATE UNIQUE INDEX IF NOT EXISTS "whatsapp_contacts_tracking_token_key" ON "whatsapp_contacts"("tracking_token");
CREATE INDEX IF NOT EXISTS "whatsapp_contacts_empresa_id_idx" ON "whatsapp_contacts"("empresa_id");
CREATE INDEX IF NOT EXISTS "whatsapp_contacts_empresa_id_customer_id_idx" ON "whatsapp_contacts"("empresa_id", "customer_id");
CREATE INDEX IF NOT EXISTS "whatsapp_contacts_empresa_id_last_order_at_idx" ON "whatsapp_contacts"("empresa_id", "last_order_at");
CREATE INDEX IF NOT EXISTS "whatsapp_contacts_empresa_id_total_spent_idx" ON "whatsapp_contacts"("empresa_id", "total_spent");

-- Campaign templates
CREATE TABLE IF NOT EXISTS "campaign_templates" (
    "id" TEXT NOT NULL,
    "empresa_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "body" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "campaign_templates_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "campaign_templates_empresa_id_name_key" ON "campaign_templates"("empresa_id", "name");
CREATE INDEX IF NOT EXISTS "campaign_templates_empresa_id_idx" ON "campaign_templates"("empresa_id");

-- Marketing campaigns
CREATE TABLE IF NOT EXISTS "marketing_campaigns" (
    "id" TEXT NOT NULL,
    "empresa_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "status" "CampaignStatus" NOT NULL DEFAULT 'DRAFT',
    "tracking_code" TEXT NOT NULL,
    "template_id" TEXT,
    "message_body" TEXT NOT NULL,
    "segment" "CampaignSegment" NOT NULL DEFAULT 'ALL',
    "segment_rules" JSONB,
    "inactive_days" INTEGER,
    "start_date" DATE,
    "end_date" DATE,
    "start_time" TEXT NOT NULL DEFAULT '09:00',
    "end_time" TEXT NOT NULL DEFAULT '18:00',
    "weekdays" INTEGER[] DEFAULT ARRAY[0,1,2,3,4,5,6]::INTEGER[],
    "daily_limit" INTEGER NOT NULL DEFAULT 200,
    "interval_min_seconds" INTEGER NOT NULL DEFAULT 30,
    "interval_max_seconds" INTEGER NOT NULL DEFAULT 90,
    "min_interval_days" INTEGER,
    "instance_id" TEXT,
    "link_path" TEXT,
    "total_audience" INTEGER NOT NULL DEFAULT 0,
    "launched_at" TIMESTAMP(3),
    "finished_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "marketing_campaigns_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "marketing_campaigns_empresa_id_tracking_code_key" ON "marketing_campaigns"("empresa_id", "tracking_code");
CREATE INDEX IF NOT EXISTS "marketing_campaigns_empresa_id_status_idx" ON "marketing_campaigns"("empresa_id", "status");
CREATE INDEX IF NOT EXISTS "marketing_campaigns_empresa_id_created_at_idx" ON "marketing_campaigns"("empresa_id", "created_at");

-- Campaign recipients (fila de envio)
CREATE TABLE IF NOT EXISTS "campaign_recipients" (
    "id" TEXT NOT NULL,
    "empresa_id" TEXT NOT NULL,
    "campaign_id" TEXT NOT NULL,
    "contact_id" TEXT NOT NULL,
    "status" "CampaignRecipientStatus" NOT NULL DEFAULT 'PENDING',
    "scheduled_at" TIMESTAMP(3),
    "sent_at" TIMESTAMP(3),
    "delivered_at" TIMESTAMP(3),
    "read_at" TIMESTAMP(3),
    "replied_at" TIMESTAMP(3),
    "reply_time_seconds" INTEGER,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "last_error" TEXT,
    "rendered_message" TEXT,
    "tracking_url" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "campaign_recipients_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "campaign_recipients_campaign_id_contact_id_key" ON "campaign_recipients"("campaign_id", "contact_id");
CREATE INDEX IF NOT EXISTS "campaign_recipients_empresa_id_status_scheduled_at_idx" ON "campaign_recipients"("empresa_id", "status", "scheduled_at");
CREATE INDEX IF NOT EXISTS "campaign_recipients_campaign_id_status_idx" ON "campaign_recipients"("campaign_id", "status");
CREATE INDEX IF NOT EXISTS "campaign_recipients_contact_id_idx" ON "campaign_recipients"("contact_id");

-- WhatsApp messages (conversas e historico)
CREATE TABLE IF NOT EXISTS "whatsapp_messages" (
    "id" TEXT NOT NULL,
    "empresa_id" TEXT NOT NULL,
    "instance_id" TEXT,
    "contact_id" TEXT,
    "campaign_id" TEXT,
    "recipient_id" TEXT,
    "evolution_message_id" TEXT,
    "direction" "WhatsAppMessageDirection" NOT NULL DEFAULT 'INBOUND',
    "from_me" BOOLEAN NOT NULL DEFAULT false,
    "message_type" TEXT NOT NULL DEFAULT 'text',
    "content" TEXT,
    "status" "WhatsAppMessageStatus" NOT NULL DEFAULT 'RECEIVED',
    "sent_at" TIMESTAMP(3),
    "delivered_at" TIMESTAMP(3),
    "read_at" TIMESTAMP(3),
    "raw" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "whatsapp_messages_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "whatsapp_messages_empresa_id_contact_id_created_at_idx" ON "whatsapp_messages"("empresa_id", "contact_id", "created_at");
CREATE INDEX IF NOT EXISTS "whatsapp_messages_empresa_id_evolution_message_id_idx" ON "whatsapp_messages"("empresa_id", "evolution_message_id");
CREATE INDEX IF NOT EXISTS "whatsapp_messages_empresa_id_campaign_id_idx" ON "whatsapp_messages"("empresa_id", "campaign_id");
CREATE INDEX IF NOT EXISTS "whatsapp_messages_recipient_id_idx" ON "whatsapp_messages"("recipient_id");

-- Campaign events (jornada completa)
CREATE TABLE IF NOT EXISTS "campaign_events" (
    "id" TEXT NOT NULL,
    "empresa_id" TEXT NOT NULL,
    "campaign_id" TEXT NOT NULL,
    "recipient_id" TEXT,
    "contact_id" TEXT,
    "type" "CampaignEventType" NOT NULL,
    "source" TEXT,
    "device" TEXT,
    "referrer" TEXT,
    "url" TEXT,
    "value" DECIMAL(10,2),
    "order_id" TEXT,
    "metadata" JSONB,
    "occurred_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "campaign_events_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "campaign_events_empresa_id_campaign_id_type_idx" ON "campaign_events"("empresa_id", "campaign_id", "type");
CREATE INDEX IF NOT EXISTS "campaign_events_empresa_id_contact_id_occurred_at_idx" ON "campaign_events"("empresa_id", "contact_id", "occurred_at");
CREATE INDEX IF NOT EXISTS "campaign_events_recipient_id_idx" ON "campaign_events"("recipient_id");
CREATE INDEX IF NOT EXISTS "campaign_events_order_id_idx" ON "campaign_events"("order_id");

-- Evolution webhook logs
CREATE TABLE IF NOT EXISTS "evolution_webhook_logs" (
    "id" TEXT NOT NULL,
    "empresa_id" TEXT,
    "instance_id" TEXT,
    "event" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "processed_at" TIMESTAMP(3),
    "error" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "evolution_webhook_logs_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "evolution_webhook_logs_empresa_id_created_at_idx" ON "evolution_webhook_logs"("empresa_id", "created_at");
CREATE INDEX IF NOT EXISTS "evolution_webhook_logs_instance_id_idx" ON "evolution_webhook_logs"("instance_id");

-- Foreign keys (condicionais para permitir reexecucao idempotente)
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'whatsapp_instances_empresa_id_fkey') THEN
        ALTER TABLE "whatsapp_instances" ADD CONSTRAINT "whatsapp_instances_empresa_id_fkey"
            FOREIGN KEY ("empresa_id") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'whatsapp_contacts_empresa_id_fkey') THEN
        ALTER TABLE "whatsapp_contacts" ADD CONSTRAINT "whatsapp_contacts_empresa_id_fkey"
            FOREIGN KEY ("empresa_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'whatsapp_contacts_customer_id_fkey') THEN
        ALTER TABLE "whatsapp_contacts" ADD CONSTRAINT "whatsapp_contacts_customer_id_fkey"
            FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'whatsapp_contacts_instance_id_fkey') THEN
        ALTER TABLE "whatsapp_contacts" ADD CONSTRAINT "whatsapp_contacts_instance_id_fkey"
            FOREIGN KEY ("instance_id") REFERENCES "whatsapp_instances"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'whatsapp_messages_empresa_id_fkey') THEN
        ALTER TABLE "whatsapp_messages" ADD CONSTRAINT "whatsapp_messages_empresa_id_fkey"
            FOREIGN KEY ("empresa_id") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'whatsapp_messages_instance_id_fkey') THEN
        ALTER TABLE "whatsapp_messages" ADD CONSTRAINT "whatsapp_messages_instance_id_fkey"
            FOREIGN KEY ("instance_id") REFERENCES "whatsapp_instances"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'whatsapp_messages_contact_id_fkey') THEN
        ALTER TABLE "whatsapp_messages" ADD CONSTRAINT "whatsapp_messages_contact_id_fkey"
            FOREIGN KEY ("contact_id") REFERENCES "whatsapp_contacts"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'whatsapp_messages_campaign_id_fkey') THEN
        ALTER TABLE "whatsapp_messages" ADD CONSTRAINT "whatsapp_messages_campaign_id_fkey"
            FOREIGN KEY ("campaign_id") REFERENCES "marketing_campaigns"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'whatsapp_messages_recipient_id_fkey') THEN
        ALTER TABLE "whatsapp_messages" ADD CONSTRAINT "whatsapp_messages_recipient_id_fkey"
            FOREIGN KEY ("recipient_id") REFERENCES "campaign_recipients"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'campaign_templates_empresa_id_fkey') THEN
        ALTER TABLE "campaign_templates" ADD CONSTRAINT "campaign_templates_empresa_id_fkey"
            FOREIGN KEY ("empresa_id") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'marketing_campaigns_empresa_id_fkey') THEN
        ALTER TABLE "marketing_campaigns" ADD CONSTRAINT "marketing_campaigns_empresa_id_fkey"
            FOREIGN KEY ("empresa_id") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'marketing_campaigns_template_id_fkey') THEN
        ALTER TABLE "marketing_campaigns" ADD CONSTRAINT "marketing_campaigns_template_id_fkey"
            FOREIGN KEY ("template_id") REFERENCES "campaign_templates"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'marketing_campaigns_instance_id_fkey') THEN
        ALTER TABLE "marketing_campaigns" ADD CONSTRAINT "marketing_campaigns_instance_id_fkey"
            FOREIGN KEY ("instance_id") REFERENCES "whatsapp_instances"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'campaign_recipients_campaign_id_fkey') THEN
        ALTER TABLE "campaign_recipients" ADD CONSTRAINT "campaign_recipients_campaign_id_fkey"
            FOREIGN KEY ("campaign_id") REFERENCES "marketing_campaigns"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'campaign_recipients_contact_id_fkey') THEN
        ALTER TABLE "campaign_recipients" ADD CONSTRAINT "campaign_recipients_contact_id_fkey"
            FOREIGN KEY ("contact_id") REFERENCES "whatsapp_contacts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'campaign_events_campaign_id_fkey') THEN
        ALTER TABLE "campaign_events" ADD CONSTRAINT "campaign_events_campaign_id_fkey"
            FOREIGN KEY ("campaign_id") REFERENCES "marketing_campaigns"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'campaign_events_recipient_id_fkey') THEN
        ALTER TABLE "campaign_events" ADD CONSTRAINT "campaign_events_recipient_id_fkey"
            FOREIGN KEY ("recipient_id") REFERENCES "campaign_recipients"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'campaign_events_contact_id_fkey') THEN
        ALTER TABLE "campaign_events" ADD CONSTRAINT "campaign_events_contact_id_fkey"
            FOREIGN KEY ("contact_id") REFERENCES "whatsapp_contacts"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'campaign_events_empresa_id_fkey') THEN
        ALTER TABLE "campaign_events" ADD CONSTRAINT "campaign_events_empresa_id_fkey"
            FOREIGN KEY ("empresa_id") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'evolution_webhook_logs_instance_id_fkey') THEN
        ALTER TABLE "evolution_webhook_logs" ADD CONSTRAINT "evolution_webhook_logs_instance_id_fkey"
            FOREIGN KEY ("instance_id") REFERENCES "whatsapp_instances"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'orders_campanha_id_fkey') THEN
        ALTER TABLE "orders" ADD CONSTRAINT "orders_campanha_id_fkey"
            FOREIGN KEY ("campanha_id") REFERENCES "marketing_campaigns"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'orders_campanha_contato_id_fkey') THEN
        ALTER TABLE "orders" ADD CONSTRAINT "orders_campanha_contato_id_fkey"
            FOREIGN KEY ("campanha_contato_id") REFERENCES "whatsapp_contacts"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS "orders_empresa_id_campanha_id_idx" ON "orders"("empresa_id", "campanha_id");
CREATE INDEX IF NOT EXISTS "customers_empresa_id_phone_idx" ON "customers"("empresa_id", "phone");
