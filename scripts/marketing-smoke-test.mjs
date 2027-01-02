import { randomUUID } from "node:crypto";
import process from "node:process";
import nextEnv from "@next/env";
import { PrismaClient } from "@prisma/client";

nextEnv.loadEnvConfig(process.cwd());

const BASE_URL = process.env.SMOKE_BASE_URL ?? "http://127.0.0.1:3000";
const prisma = new PrismaClient();
const suffix = randomUUID().replace(/-/g, "").slice(0, 8);
const phone = `5599${Date.now().toString().slice(-8)}${Math.floor(Math.random() * 90 + 10)}`;
const contactName = `Cliente Marketing ${suffix}`;
const trackingCode = `promo-${suffix}`;
const templateName = `Modelo Marketing ${suffix}`;
const evolutionMessageId = `out-${suffix}`;
const inboundMessageId = `in-${suffix}`;

const created = {
  templateId: null,
  campaignId: null,
  duplicateCampaignId: null,
  orderId: null,
  instanceId: null,
  contactId: null,
  customerId: null,
};

let passed = 0;

function assert(condition, message) {
  if (!condition) {
    throw new Error(`ASSERTIVA FALHOU: ${message}`);
  }
  passed += 1;
  console.log(`  [ok] ${message}`);
}

function section(title) {
  console.log(`\n${title}`);
}

function localDateKey(date = new Date()) {
  const timezone = process.env.MARKETING_TIMEZONE || process.env.TZ || "America/Sao_Paulo";
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

async function readJson(response) {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

async function login(username, password) {
  const response = await fetch(`${BASE_URL}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password }),
  });
  const data = await readJson(response);
  if (!response.ok) {
    throw new Error(
      `Login de "${username}" falhou (${response.status}): ${data?.error ?? "sem detalhes"}`,
    );
  }
  const cookies =
    typeof response.headers.getSetCookie === "function"
      ? response.headers.getSetCookie()
      : [response.headers.get("set-cookie")].filter(Boolean);
  const cookie = cookies.map((item) => item.split(";")[0]).join("; ");
  if (!cookie.includes("comanda_session=")) {
    throw new Error(`Cookie de sessão ausente no login de "${username}".`);
  }
  return { cookie, user: data.user };
}

async function api(path, { method = "GET", cookie, body } = {}) {
  const response = await fetch(`${BASE_URL}${path}`, {
    method,
    headers: {
      ...(cookie ? { Cookie: cookie } : {}),
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  return { status: response.status, data: await readJson(response) };
}

async function cleanup() {
  const transaction = [];
  if (created.orderId) {
    transaction.push(prisma.orderItem.deleteMany({ where: { orderId: created.orderId } }));
    transaction.push(prisma.order.deleteMany({ where: { id: created.orderId } }));
  }
  if (created.duplicateCampaignId) {
    transaction.push(
      prisma.marketingCampaign.deleteMany({ where: { id: created.duplicateCampaignId } }),
    );
  }
  if (created.campaignId) {
    transaction.push(
      prisma.campaignEvent.deleteMany({ where: { campaignId: created.campaignId } }),
    );
    transaction.push(
      prisma.campaignRecipient.deleteMany({ where: { campaignId: created.campaignId } }),
    );
    transaction.push(
      prisma.marketingCampaign.deleteMany({ where: { id: created.campaignId } }),
    );
  }
  if (created.contactId) {
    transaction.push(
      prisma.whatsAppMessage.deleteMany({ where: { contactId: created.contactId } }),
    );
    transaction.push(
      prisma.campaignEvent.deleteMany({ where: { contactId: created.contactId } }),
    );
  }
  if (created.instanceId) {
    transaction.push(
      prisma.evolutionWebhookLog.deleteMany({ where: { instanceId: created.instanceId } }),
    );
  }
  if (created.contactId) {
    transaction.push(
      prisma.whatsAppContact.deleteMany({ where: { id: created.contactId } }),
    );
  }
  if (created.instanceId) {
    transaction.push(
      prisma.whatsAppInstance.deleteMany({ where: { id: created.instanceId } }),
    );
  }
  if (created.templateId) {
    transaction.push(
      prisma.campaignTemplate.deleteMany({ where: { id: created.templateId } }),
    );
  }
  if (created.customerId) {
    transaction.push(prisma.customer.deleteMany({ where: { id: created.customerId } }));
  }
  if (transaction.length > 0) {
    await prisma.$transaction(transaction).catch((error) => {
      console.warn("[cleanup] Aviso ao limpar dados do teste:", error.message);
    });
  }
}

async function main() {
  const username = process.env.SMOKE_ADMIN_USERNAME ?? "admin";
  const password = process.env.SEED_ADMIN_PASSWORD ?? "admin123";
  const admin = await login(username, password);
  const userRow = await prisma.user.findUnique({
    where: { username },
    select: { companyId: true },
  });
  const companyId = userRow?.companyId;
  if (!companyId) throw new Error("Empresa do administrador não encontrada.");

  const menu = await prisma.menuConfig.findUnique({
    where: { companyId },
    select: { slug: true, active: true },
  });
  if (!menu) throw new Error("Cardápio digital da empresa não encontrado. Rode o seed.");
  const product = await prisma.product.findFirst({
    where: { companyId, active: true },
    orderBy: { price: "asc" },
    select: { id: true, name: true, price: true },
  });
  if (!product) throw new Error("Nenhum produto ativo encontrado para o teste.");
  const price = Number(product.price);

  const customer = await prisma.customer.create({
    data: { companyId, name: contactName, phone },
    select: { id: true },
  });
  created.customerId = customer.id;

  try {
    section("1. Permissões e configuração");
    const unauth = await api("/api/whatsapp/instances");
    assert(unauth.status === 401, "API do WhatsApp exige autenticação (401)");

    const unauthCampaigns = await api("/api/marketing/campaigns");
    assert(unauthCampaigns.status === 401, "API de campanhas exige autenticação (401)");

    const config = await api("/api/marketing/config", {
      method: "PATCH",
      cookie: admin.cookie,
      body: { campaignMinIntervalDays: 7, attributionWindowDays: 7 },
    });
    assert(
      config.status === 200 &&
        config.data.config.campaignMinIntervalDays === 7 &&
        config.data.config.attributionWindowDays === 7,
      "Configuração de frequência e atribuição salva",
    );

    section("2. Base de clientes e sincronização");
    const sync = await api("/api/marketing/contacts/sync", {
      method: "POST",
      cookie: admin.cookie,
    });
    assert(sync.status === 200 && sync.data.local.customersSynced >= 1, "Sincronização local incorpora clientes cadastrados");

    const contacts = await api(
      `/api/marketing/contacts?search=${encodeURIComponent(contactName)}`,
      { cookie: admin.cookie },
    );
    const contact = contacts.data?.items?.find((item) => item.phone === phone);
    assert(contacts.status === 200 && Boolean(contact), "Contato criado a partir do cliente cadastrado");
    assert(contact.isCustomer && contact.fromWhatsApp === false, "Contato mantém vínculo com cliente cadastrado");
    created.contactId = contact.id;

    section("3. Modelos de mensagem");
    const template = await api("/api/marketing/templates", {
      method: "POST",
      cookie: admin.cookie,
      body: {
        name: templateName,
        description: "Modelo criado pelo teste de marketing",
        body: "Olá {{primeiro_nome}}, aproveite as novidades da {{empresa}}: {{link}}",
      },
    });
    assert(template.status === 201 && template.data.template.name === templateName, "Modelo de mensagem criado");
    created.templateId = template.data.template.id;

    section("4. Campanha: criação, duplicação e ativação");
    const today = localDateKey();
    const tomorrow = localDateKey(new Date(Date.now() + 86400000));
    const campaignResponse = await api("/api/marketing/campaigns", {
      method: "POST",
      cookie: admin.cookie,
      body: {
        name: `Campanha Smoke ${suffix}`,
        description: "Campanha criada pelo teste automatizado",
        messageBody:
          "Olá {{primeiro_nome}}! Sentimos sua falta na {{empresa}}. Seu último pedido foi em {{ultimo_pedido}}. Confira: {{link}}",
        templateId: created.templateId,
        segment: "ALL",
        startDate: today,
        endDate: tomorrow,
        startTime: "00:00",
        endTime: "23:59",
        weekdays: [0, 1, 2, 3, 4, 5, 6],
        dailyLimit: 50,
        intervalMinSeconds: 1,
        intervalMaxSeconds: 2,
        minIntervalDays: 0,
        trackingCode,
      },
    });
    assert(campaignResponse.status === 201, "Campanha criada como rascunho (201)");
    const campaign = campaignResponse.data.campaign;
    created.campaignId = campaign.id;
    assert(campaign.status === "DRAFT", "Campanha inicia em rascunho");
    assert(
      campaign.trackingBaseUrl?.includes(`campanha=${trackingCode}`) &&
        campaign.trackingBaseUrl.includes(`/cardapio/${menu.slug}`),
      "Link rastreável gerado automaticamente",
    );

    const duplicate = await api(`/api/marketing/campaigns/${campaign.id}/duplicate`, {
      method: "POST",
      cookie: admin.cookie,
    });
    assert(
      duplicate.status === 201 &&
        duplicate.data.campaign.status === "DRAFT" &&
        duplicate.data.campaign.trackingCode !== trackingCode,
      "Campanha duplicada com novo código de rastreamento",
    );
    created.duplicateCampaignId = duplicate.data.campaign.id;
    const deleteDuplicate = await api(`/api/marketing/campaigns/${created.duplicateCampaignId}`, {
      method: "DELETE",
      cookie: admin.cookie,
    });
    assert(deleteDuplicate.status === 200, "Rascunho duplicado pode ser excluído");
    created.duplicateCampaignId = null;

    const activate = await api(`/api/marketing/campaigns/${campaign.id}/activate`, {
      method: "POST",
      cookie: admin.cookie,
    });
    assert(activate.status === 200 && activate.data.campaign.status === "ACTIVE", "Campanha ativada");
    assert(activate.data.campaign.totalAudience >= 1, "Audiência calculada na ativação");

    const detailAfterActivate = await api(`/api/marketing/campaigns/${campaign.id}`, {
      cookie: admin.cookie,
    });
    const recipient = detailAfterActivate.data.recipients.find(
      (item) => item.contactId === contact.id,
    );
    assert(Boolean(recipient), "Cliente incluído na fila da campanha");
    assert(
      recipient.status === "SCHEDULED" && recipient.trackingUrl?.includes(`cid=${contact.trackingToken}`),
      "Envio agendado com link rastreável individual",
    );

    const pause = await api(`/api/marketing/campaigns/${campaign.id}/pause`, {
      method: "POST",
      cookie: admin.cookie,
    });
    assert(pause.status === 200 && pause.data.campaign.status === "PAUSED", "Campanha pausada");

    section("5. Rastreamento da jornada");
    const menuUrl = `${BASE_URL}/cardapio/${menu.slug}?campanha=${trackingCode}&cid=${contact.trackingToken}`;
    const pageResponse = await fetch(menuUrl, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36",
        Referer: "https://www.instagram.com/",
      },
    });
    assert(pageResponse.status === 200, "Cardápio público abre com link rastreável");

    const productEvent = await api(`/api/cardapio/${menu.slug}/track`, {
      method: "POST",
      body: {
        event: "product_view",
        campaignCode: trackingCode,
        cid: contact.trackingToken,
        productId: product.id,
        productName: product.name,
        category: "Teste",
        value: price,
        source: "whatsapp",
      },
    });
    assert(productEvent.status === 200 && productEvent.data.recorded === true, "Evento de produto visualizado registrado");

    const engagementEvent = await api(`/api/cardapio/${menu.slug}/track`, {
      method: "POST",
      body: {
        event: "menu_engagement",
        campaignCode: trackingCode,
        cid: contact.trackingToken,
        durationSeconds: 42,
        sessionId: `session-${suffix}`,
      },
    });
    assert(engagementEvent.status === 200 && engagementEvent.data.recorded === true, "Tempo de permanência registrado");

    const whatsappClickEvent = await api(`/api/cardapio/${menu.slug}/track`, {
      method: "POST",
      body: {
        event: "whatsapp_click",
        campaignCode: trackingCode,
        cid: contact.trackingToken,
        source: "whatsapp",
      },
    });
    assert(whatsappClickEvent.status === 200 && whatsappClickEvent.data.recorded === true, "Clique no WhatsApp registrado");

    const detailAfterTracking = await api(`/api/marketing/campaigns/${campaign.id}`, {
      cookie: admin.cookie,
    });
    const trackingMetrics = detailAfterTracking.data.metrics;
    assert(trackingMetrics.clicks >= 1, "Métrica de cliques registrada");
    assert(trackingMetrics.menuViews >= 1, "Métrica de visualizações do cardápio registrada");
    assert(trackingMetrics.productViews >= 1, "Métrica de produtos visualizados registrada");
    assert(trackingMetrics.engagementSeconds >= 42, "Métrica de tempo de permanência registrada");

    section("6. Webhook: envio, entrega, leitura e resposta");
    const instance = await prisma.whatsAppInstance.create({
      data: {
        companyId,
        name: `Smoke WhatsApp ${suffix}`,
        instanceName: `smoke-${suffix}`,
        webhookToken: `token-${suffix}`,
        status: "CONNECTED",
      },
      select: { id: true, webhookToken: true, instanceName: true },
    });
    created.instanceId = instance.id;

    const sentAt = new Date(Date.now() - 120000);
    await prisma.campaignRecipient.update({
      where: { id: recipient.id },
      data: {
        status: "SENT",
        sentAt,
        attempts: 1,
        renderedMessage: "Mensagem de teste",
      },
    });
    await prisma.whatsAppMessage.create({
      data: {
        companyId,
        instanceId: instance.id,
        contactId: contact.id,
        campaignId: campaign.id,
        recipientId: recipient.id,
        evolutionMessageId,
        direction: "OUTBOUND",
        fromMe: true,
        messageType: "text",
        content: "Mensagem de teste",
        status: "SENT",
        sentAt,
      },
    });
    await prisma.campaignEvent.create({
      data: {
        companyId,
        campaignId: campaign.id,
        recipientId: recipient.id,
        contactId: contact.id,
        type: "MESSAGE_SENT",
        source: "campanha",
        occurredAt: sentAt,
      },
    });

    const deliveredWebhook = await api(`/api/webhooks/evolution/${instance.webhookToken}`, {
      method: "POST",
      body: {
        event: "messages.update",
        instance: instance.instanceName,
        data: [{ key: { id: evolutionMessageId }, update: { status: 3 } }],
      },
    });
    assert(deliveredWebhook.status === 200 && deliveredWebhook.data.processed === true, "Webhook de entrega processado");

    const readWebhook = await api(`/api/webhooks/evolution/${instance.webhookToken}`, {
      method: "POST",
      body: {
        event: "messages.update",
        instance: instance.instanceName,
        data: [{ key: { id: evolutionMessageId }, update: { status: 4 } }],
      },
    });
    assert(readWebhook.status === 200 && readWebhook.data.processed === true, "Webhook de leitura processado");

    const replyWebhook = await api(`/api/webhooks/evolution/${instance.webhookToken}`, {
      method: "POST",
      body: {
        event: "messages.upsert",
        instance: instance.instanceName,
        data: {
          key: {
            remoteJid: `${phone}@s.whatsapp.net`,
            fromMe: false,
            id: inboundMessageId,
          },
          pushName: contactName,
          message: { conversation: "Quero fazer um pedido!" },
          messageTimestamp: Math.floor(Date.now() / 1000),
        },
      },
    });
    assert(replyWebhook.status === 200 && replyWebhook.data.processed === true, "Webhook de resposta processado");

    const detailAfterReply = await api(`/api/marketing/campaigns/${campaign.id}`, {
      cookie: admin.cookie,
    });
    const replyRecipient = detailAfterReply.data.recipients.find((item) => item.id === recipient.id);
    assert(detailAfterReply.data.metrics.delivered >= 1, "Métrica de mensagens entregues atualizada");
    assert(detailAfterReply.data.metrics.conversationsStarted >= 1, "Métrica de conversas iniciadas atualizada");
    assert(Boolean(replyRecipient.repliedAt) && replyRecipient.replyTimeSeconds >= 0, "Tempo até resposta registrado");

    const webhookLogs = await prisma.evolutionWebhookLog.count({
      where: { instanceId: instance.id },
    });
    assert(webhookLogs >= 3, "Eventos de webhook registrados em log");

    section("7. Atribuição de pedido e retorno financeiro");
    await prisma.whatsAppContact.update({
      where: { id: contact.id },
      data: {
        totalOrders: 1,
        totalSpent: 50,
        lastOrderAt: new Date(Date.now() - 45 * 86400000),
        lastOrderValue: 50,
      },
    });

    const createOrder = await api("/api/orders", {
      method: "POST",
      cookie: admin.cookie,
      body: { customerName: contactName, tableNumber: "MKT" },
    });
    assert(createOrder.status === 201, "Comanda criada para cliente da campanha");
    created.orderId = createOrder.data.order.id;

    const addItem = await api(`/api/orders/${created.orderId}/items`, {
      method: "POST",
      cookie: admin.cookie,
      body: { productId: product.id, quantity: 1 },
    });
    assert(addItem.status === 201, "Item adicionado à comanda");
    for (const status of ["PREPARING", "READY", "DELIVERED"]) {
      const update = await api(`/api/orders/${created.orderId}/status`, {
        method: "PATCH",
        cookie: admin.cookie,
        body: { status },
      });
      assert(update.status === 200, `Comanda avança para ${status}`);
    }
    const close = await api(`/api/orders/${created.orderId}/close`, {
      method: "POST",
      cookie: admin.cookie,
      body: { paymentMethod: "PIX" },
    });
    assert(close.status === 200 && close.data.order.status === "CLOSED", "Comanda fechada");

    const orderRow = await prisma.order.findUnique({
      where: { id: created.orderId },
      select: { campaignId: true, campaignContactId: true },
    });
    assert(
      orderRow.campaignId === campaign.id && orderRow.campaignContactId === contact.id,
      "Pedido atribuído automaticamente à campanha e ao cliente",
    );

    const detailAfterOrder = await api(`/api/marketing/campaigns/${campaign.id}`, {
      cookie: admin.cookie,
    });
    const finalMetrics = detailAfterOrder.data.metrics;
    assert(finalMetrics.orders >= 1, "Métrica de pedidos atribuídos atualizada");
    assert(finalMetrics.revenue >= price, "Receita gerada contabilizada");
    assert(finalMetrics.reactivatedCustomers >= 1, "Cliente reativado contabilizado");
    assert(finalMetrics.conversionRate > 0, "Taxa de conversão calculada");
    assert(finalMetrics.averageTicket >= price, "Ticket médio calculado");

    section("8. Relatórios, comparação, insights e histórico");
    const overview = await api("/api/marketing/overview", { cookie: admin.cookie });
    assert(
      overview.status === 200 &&
        overview.data.overview.totals.revenue >= price &&
        overview.data.overview.insights.provider === "rules",
      "Visão geral e insights retornam dados da campanha",
    );

    const insights = await api("/api/marketing/insights", { cookie: admin.cookie });
    const topSold = insights.data?.insights?.topSoldProducts ?? [];
    assert(
      insights.status === 200 && topSold.some((item) => item.productId === product.id),
      "Insight de produtos vendidos por campanhas inclui o produto do pedido",
    );

    const comparison = await api(
      `/api/marketing/comparison?from=${today}&to=${today}`,
      { cookie: admin.cookie },
    );
    assert(
      comparison.status === 200 &&
        comparison.data.items.some((item) => item.campaignId === campaign.id && item.metrics.orders >= 1),
      "Comparação de campanhas inclui o resultado do período",
    );
    assert(
      comparison.data.winners && "topRevenue" in comparison.data.winners,
      "Comparação calcula destaques automaticamente",
    );

    const report = await api(`/api/marketing/reports?from=${today}&to=${today}`, {
      cookie: admin.cookie,
    });
    assert(report.status === 200 && report.data.report.totals.revenue >= price, "Relatório consolida a receita do período");

    const history = await api(
      `/api/marketing/history?campaignId=${campaign.id}&search=${encodeURIComponent(contactName)}`,
      { cookie: admin.cookie },
    );
    const historyRow = history.data?.items?.find((item) => item.recipientId === recipient.id);
    assert(history.status === 200 && Boolean(historyRow), "Histórico lista o envio da campanha");
    assert(
      historyRow.evolutionMessageId === evolutionMessageId &&
        historyRow.instanceName?.includes(`Smoke WhatsApp ${suffix}`) &&
        historyRow.conversionOrders >= 1 &&
        historyRow.conversionRevenue >= price,
      "Histórico contém ID da Evolution, instância e conversão obtida",
    );

    const finish = await api(`/api/marketing/campaigns/${campaign.id}/finish`, {
      method: "POST",
      cookie: admin.cookie,
    });
    assert(finish.status === 200 && finish.data.campaign.status === "FINISHED", "Campanha finalizada");
    const reactivateFinished = await api(`/api/marketing/campaigns/${campaign.id}/activate`, {
      method: "POST",
      cookie: admin.cookie,
    });
    assert(reactivateFinished.status === 409, "Campanha finalizada não é reativada (409)");
  } finally {
    await cleanup();
  }

  console.log(`\nTeste de Marketing Inteligente concluído com sucesso: ${passed} verificações.`);
}

main()
  .catch((error) => {
    console.error(`\nTeste de Marketing Inteligente falhou: ${error.message}`);
    if (error.stack) console.error(error.stack.split("\n").slice(1, 4).join("\n"));
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
