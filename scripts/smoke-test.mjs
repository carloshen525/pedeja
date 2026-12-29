import { randomUUID } from "node:crypto";
import { unlink } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import nextEnv from "@next/env";
import { PrismaClient } from "@prisma/client";
import sharp from "sharp";
import { io } from "socket.io-client";

nextEnv.loadEnvConfig(process.cwd());

const BASE_URL = process.env.SMOKE_BASE_URL ?? "http://127.0.0.1:3000";
const prisma = new PrismaClient();
const suffix = randomUUID().replace(/-/g, "").slice(0, 8);

const created = {
  orderIds: [],
  productIds: [],
  imageUrls: [],
  categoryId: null,
  userId: null,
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

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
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

function connectSocket(cookie) {
  return new Promise((resolve, reject) => {
    const socket = io(BASE_URL, {
      path: "/socket.io",
      transports: ["websocket"],
      extraHeaders: cookie ? { Cookie: cookie } : {},
      reconnection: false,
      forceNew: true,
      timeout: 6000,
    });

    const timer = setTimeout(() => {
      socket.close();
      reject(new Error("Timeout ao conectar o Socket.IO."));
    }, 8000);

    socket.once("connect", () => {
      clearTimeout(timer);
      resolve(socket);
    });
    socket.once("connect_error", (error) => {
      clearTimeout(timer);
      socket.close();
      reject(error);
    });
  });
}

function trackEvents(socket) {
  const events = [];
  socket.onAny((event, payload) => {
    events.push({ event, payload, at: Date.now() });
  });
  return events;
}

async function waitForEvent(events, predicate, description, timeout = 6000) {
  const startedAt = Date.now();
  while (Date.now() - startedAt < timeout) {
    const found = events.find(predicate);
    if (found) return found;
    await sleep(30);
  }
  throw new Error(
    `Timeout aguardando "${description}". Eventos recebidos: ${
      events.map((item) => item.event).join(", ") || "nenhum"
    }`,
  );
}

function getUploadProductsDir() {
  const configured = process.env.UPLOAD_DIR?.trim() || "uploads";
  const root = path.isAbsolute(configured)
    ? configured
    : path.resolve(process.cwd(), configured);
  return path.join(root, "products");
}

function trackProduct(product) {
  if (product?.id && !created.productIds.includes(product.id)) {
    created.productIds.push(product.id);
  }
  if (product?.imageUrl && !created.imageUrls.includes(product.imageUrl)) {
    created.imageUrls.push(product.imageUrl);
  }
}

async function removeTrackedImageFiles() {
  const productsDir = getUploadProductsDir();
  for (const imageUrl of created.imageUrls) {
    const match = /^\/uploads\/products\/([A-Za-z0-9-]+\.webp)$/.exec(imageUrl);
    if (!match) continue;
    await unlink(path.join(productsDir, match[1])).catch(() => undefined);
    await unlink(path.join(productsDir, "thumbs", match[1])).catch(() => undefined);
  }
}

async function cleanup() {
  console.log("\nLimpeza dos dados de teste");
  try {
    if (created.orderIds.length > 0) {
      await prisma.order.deleteMany({ where: { id: { in: created.orderIds } } });
      const remaining = await prisma.order.count();
      if (remaining === 0) {
        await prisma.$executeRawUnsafe(
          'ALTER SEQUENCE "orders_number_seq" RESTART WITH 1',
        );
      }
    }
    if (created.productIds.length > 0) {
      await prisma.product.deleteMany({ where: { id: { in: created.productIds } } });
    }
    await removeTrackedImageFiles();
    if (created.categoryId) {
      await prisma.category.deleteMany({ where: { id: created.categoryId } });
    }
    if (created.userId) {
      await prisma.user.deleteMany({ where: { id: created.userId } });
    }
    console.log("  [ok] Dados de teste removidos");
  } catch (error) {
    console.error("  [aviso] Falha na limpeza:", error);
  } finally {
    await prisma.$disconnect();
  }
}

async function apiForm(pathname, { method = "POST", cookie, formData } = {}) {
  const response = await fetch(`${BASE_URL}${pathname}`, {
    method,
    headers: { ...(cookie ? { Cookie: cookie } : {}) },
    body: formData,
  });
  return { status: response.status, data: await readJson(response) };
}

async function fetchAsset(assetUrl) {
  const response = await fetch(`${BASE_URL}${assetUrl}`);
  const buffer = Buffer.from(await response.arrayBuffer());
  return {
    status: response.status,
    contentType: response.headers.get("content-type"),
    cacheControl: response.headers.get("cache-control"),
    buffer,
  };
}

async function createTestImage(format, width, height, background) {
  const image = sharp({
    create: { width, height, channels: 3, background },
  });
  if (format === "jpeg") return image.jpeg({ quality: 88 }).toBuffer();
  if (format === "webp") return image.webp({ quality: 88 }).toBuffer();
  return image.png().toBuffer();
}

function buildProductFormData({
  name,
  code,
  price,
  categoryId,
  active = true,
  removeImage,
  imageBuffer,
  imageName,
  imageType,
} = {}) {
  const formData = new FormData();
  if (name !== undefined) formData.append("name", name);
  if (code !== undefined) formData.append("code", code);
  if (price !== undefined) formData.append("price", String(price));
  if (categoryId !== undefined) formData.append("categoryId", categoryId);
  if (active !== undefined) formData.append("active", String(active));
  if (removeImage !== undefined) formData.append("removeImage", String(removeImage));
  if (imageBuffer) {
    formData.append("image", new Blob([imageBuffer], { type: imageType }), imageName);
  }
  return formData;
}

async function main() {
  console.log(`Smoke test PedeJá em ${BASE_URL}`);
  const sockets = {};

  try {
    section("1. Saúde, autenticação e permissões de sessão");
    const health = await api("/api/health");
    assert(health.status === 200 && health.data?.status === "ok", "Health check responde 200 com banco ativo");

    const unauthOrders = await api("/api/orders");
    assert(unauthOrders.status === 401, "API de comandas exige autenticação (401)");

    const badLogin = await api("/api/auth/login", {
      method: "POST",
      body: { username: "admin", password: "senha-errada" },
    });
    assert(badLogin.status === 401, "Login com senha incorreta retorna 401");

    const admin = await login("admin", process.env.SEED_ADMIN_PASSWORD || "admin123");
    const attendant = await login("atendente", process.env.SEED_ATTENDANT_PASSWORD || "atendente123");
    const cashier = await login("caixa", process.env.SEED_CASHIER_PASSWORD || "caixa123");
    const kitchen = await login("cozinha", process.env.SEED_KITCHEN_PASSWORD || "cozinha123");

    assert(admin.user.role === "ADMIN", "Login do administrador retorna perfil ADMIN");
    assert(attendant.user.role === "ATTENDANT", "Login do atendente retorna perfil ATTENDANT");
    assert(cashier.user.role === "CASHIER", "Login do caixa retorna perfil CASHIER");
    assert(kitchen.user.role === "KITCHEN", "Login da cozinha retorna perfil KITCHEN");

    const me = await api("/api/auth/me", { cookie: attendant.cookie });
    assert(me.status === 200 && me.data?.user?.username === "atendente", "Endpoint /api/auth/me retorna a sessão atual");

    section("2. Catálogo e permissões por perfil");
    const productsResponse = await api("/api/products?all=1", { cookie: admin.cookie });
    assert(productsResponse.status === 200, "Administrador lista todos os produtos");
    const products = productsResponse.data.products;
    const burger = products.find((product) => product.code === "L001");
    const juice = products.find((product) => product.code === "B004");
    assert(Boolean(burger && juice), "Produtos do seed encontrados (L001 e B004)");

    const categoriesResponse = await api("/api/categories", { cookie: admin.cookie });
    assert(categoriesResponse.status === 200 && categoriesResponse.data.categories.length >= 6, "Categorias do seed disponíveis");
    const otherCategory = categoriesResponse.data.categories.find((category) => category.name === "Outros");

    assert((await api("/api/products?all=1", { cookie: attendant.cookie })).data.products.every((product) => product.active), "Atendente vê somente produtos ativos");
    assert((await api("/api/products", { cookie: cashier.cookie })).status === 403, "Caixa não acessa o catálogo de produtos (403)");
    assert((await api("/api/categories", { cookie: kitchen.cookie })).status === 403, "Cozinha não acessa categorias (403)");
    assert((await api("/api/users", { cookie: cashier.cookie })).status === 403, "Caixa não acessa usuários (403)");
    assert((await api("/api/reports", { cookie: attendant.cookie })).status === 403, "Atendente não acessa relatórios (403)");
    assert((await api("/api/dashboard", { cookie: kitchen.cookie })).status === 403, "Cozinha não acessa dashboard (403)");

    section("3. Tempo real: conexões Socket.IO");
    sockets.attendant = await connectSocket(attendant.cookie);
    sockets.cashier = await connectSocket(cashier.cookie);
    sockets.kitchen = await connectSocket(kitchen.cookie);
    sockets.admin = await connectSocket(admin.cookie);

    const events = {
      attendant: trackEvents(sockets.attendant),
      cashier: trackEvents(sockets.cashier),
      kitchen: trackEvents(sockets.kitchen),
      admin: trackEvents(sockets.admin),
    };

    assert(sockets.attendant.connected && sockets.cashier.connected && sockets.kitchen.connected && sockets.admin.connected, "Quatro clientes conectados simultaneamente");

    let rejectedWithoutAuth = false;
    try {
      const invalidSocket = await connectSocket(null);
      invalidSocket.close();
    } catch (error) {
      rejectedWithoutAuth = error.message === "unauthorized";
    }
    assert(rejectedWithoutAuth, "Socket sem cookie de sessão é rejeitado (unauthorized)");

    section("4. Fluxo completo da comanda com atualização em tempo real");
    const createOrder = await api("/api/orders", {
      method: "POST",
      cookie: attendant.cookie,
      body: { customerName: "Cliente Smoke", tableNumber: "99" },
    });
    assert(createOrder.status === 201, "Atendente abre uma nova comanda (201)");
    const orderId = createOrder.data.order.id;
    created.orderIds.push(orderId);
    assert(createOrder.data.order.status === "OPEN" && createOrder.data.order.number > 0, "Comanda criada com número automático e status ABERTA");

    await waitForEvent(
      events.kitchen,
      (item) => item.event === "order:created" && item.payload?.order?.id === orderId,
      "order:created na cozinha",
    );
    assert(true, "Cozinha recebe order:created em tempo real");
    await waitForEvent(
      events.cashier,
      (item) => item.event === "order:created" && item.payload?.order?.id === orderId,
      "order:created no caixa",
    );
    assert(true, "Caixa recebe order:created em tempo real");

    const emptyKitchen = await api(`/api/orders/${orderId}/status`, {
      method: "PATCH",
      cookie: attendant.cookie,
      body: { status: "PREPARING" },
    });
    assert(emptyKitchen.status === 422, "Não envia comanda vazia para o preparo (422)");

    const addBurger = await api(`/api/orders/${orderId}/items`, {
      method: "POST",
      cookie: attendant.cookie,
      body: { productId: burger.id },
    });
    assert(addBurger.status === 201 && addBurger.data.order.items[0].quantity === 1, "Adiciona produto com quantidade padrão 1");
    assert(addBurger.data.order.total === 24.9, "Total atualizado para R$ 24,90");

    await waitForEvent(
      events.cashier,
      (item) =>
        item.event === "order:updated" &&
        item.payload?.order?.id === orderId &&
        item.payload.order.total === 24.9,
      "order:updated (R$ 24,90) no caixa",
    );
    assert(true, "Caixa recebe order:updated ao adicionar item");

    const addBurgerAgain = await api(`/api/orders/${orderId}/items`, {
      method: "POST",
      cookie: attendant.cookie,
      body: { productId: burger.id },
    });
    const burgerLine = addBurgerAgain.data.order.items.find((item) => item.productId === burger.id);
    assert(burgerLine.quantity === 2 && addBurgerAgain.data.order.total === 49.8, "Clique repetido incrementa a quantidade e recalcula o total");

    const addJuice = await api(`/api/orders/${orderId}/items`, {
      method: "POST",
      cookie: attendant.cookie,
      body: { productId: juice.id, notes: "sem gelo" },
    });
    assert(addJuice.status === 201 && addJuice.data.order.items.length === 2, "Adiciona segundo produto com observação");
    const juiceLine = addJuice.data.order.items.find((item) => item.productId === juice.id);
    assert(juiceLine.notes === "sem gelo" && addJuice.data.order.total === 61.7, "Observação salva e total correto (R$ 61,70)");

    const updateQuantity = await api(`/api/orders/${orderId}/items/${burgerLine.id}`, {
      method: "PATCH",
      cookie: attendant.cookie,
      body: { quantity: 3 },
    });
    assert(updateQuantity.data.order.items.find((item) => item.id === burgerLine.id).quantity === 3 && updateQuantity.data.order.total === 86.6, "Alteração de quantidade atualiza o total (R$ 86,60)");

    await waitForEvent(
      events.kitchen,
      (item) =>
        item.event === "order:updated" &&
        item.payload?.order?.id === orderId &&
        item.payload.order.total === 86.6 &&
        item.payload.order.items.some((line) => line.id === burgerLine.id && line.quantity === 3),
      "order:updated (quantidade 3) na cozinha",
    );
    assert(true, "Cozinha recebe order:updated com a nova quantidade");

    const updateNotes = await api(`/api/orders/${orderId}/items/${juiceLine.id}`, {
      method: "PATCH",
      cookie: attendant.cookie,
      body: { notes: "sem gelo, bem cheio" },
    });
    assert(updateNotes.data.order.items.find((item) => item.id === juiceLine.id).notes === "sem gelo, bem cheio", "Edição de observação persiste");

    const addJuiceNoNotes = await api(`/api/orders/${orderId}/items`, {
      method: "POST",
      cookie: attendant.cookie,
      body: { productId: juice.id },
    });
    assert(addJuiceNoNotes.data.order.items.length === 3 && addJuiceNoNotes.data.order.total === 98.5, "Produto com observação diferente cria nova linha");
    const noNotesLine = addJuiceNoNotes.data.order.items.find((item) => item.productId === juice.id && item.notes === null);

    const removeLine = await api(`/api/orders/${orderId}/items/${noNotesLine.id}`, {
      method: "DELETE",
      cookie: attendant.cookie,
    });
    assert(removeLine.status === 200 && removeLine.data.order.items.length === 2 && removeLine.data.order.total === 86.6, "Remoção de item recalcula o total");

    const cashierAddsItem = await api(`/api/orders/${orderId}/items`, {
      method: "POST",
      cookie: cashier.cookie,
      body: { productId: burger.id },
    });
    assert(cashierAddsItem.status === 403, "Caixa não pode adicionar itens (403)");

    const attendantCloses = await api(`/api/orders/${orderId}/close`, {
      method: "POST",
      cookie: attendant.cookie,
      body: { paymentMethod: "PIX" },
    });
    assert(attendantCloses.status === 403, "Atendente não pode fechar comandas (403)");

    const kitchenStarts = await api(`/api/orders/${orderId}/status`, {
      method: "PATCH",
      cookie: kitchen.cookie,
      body: { status: "PREPARING" },
    });
    assert(kitchenStarts.status === 403, "Cozinha não pode iniciar preparo (403)");

    const skipStatus = await api(`/api/orders/${orderId}/status`, {
      method: "PATCH",
      cookie: attendant.cookie,
      body: { status: "READY" },
    });
    assert(skipStatus.status === 409, "Fluxo não permite pular etapas (409)");

    const startPreparing = await api(`/api/orders/${orderId}/status`, {
      method: "PATCH",
      cookie: attendant.cookie,
      body: { status: "PREPARING" },
    });
    assert(startPreparing.status === 200 && startPreparing.data.order.status === "PREPARING" && Boolean(startPreparing.data.order.preparingAt), "Atendente envia comanda para preparo");

    await waitForEvent(
      events.kitchen,
      (item) =>
        item.event === "order:updated" &&
        item.payload?.order?.id === orderId &&
        item.payload.order.status === "PREPARING",
      "order:updated (PREPARING) na cozinha",
    );
    assert(true, "Cozinha recebe pedido em preparo em tempo real");

    const kitchenReady = await api(`/api/orders/${orderId}/status`, {
      method: "PATCH",
      cookie: kitchen.cookie,
      body: { status: "READY" },
    });
    assert(kitchenReady.status === 200 && kitchenReady.data.order.status === "READY" && Boolean(kitchenReady.data.order.readyAt), "Cozinha marca pedido como pronto");

    await waitForEvent(
      events.cashier,
      (item) =>
        item.event === "order:updated" &&
        item.payload?.order?.id === orderId &&
        item.payload.order.status === "READY",
      "order:updated (READY) no caixa",
    );
    assert(true, "Caixa recebe atualização de pedido pronto");

    const kitchenReadyAgain = await api(`/api/orders/${orderId}/status`, {
      method: "PATCH",
      cookie: kitchen.cookie,
      body: { status: "READY" },
    });
    assert(kitchenReadyAgain.status === 409, "Transição repetida é rejeitada (409)");

    const delivered = await api(`/api/orders/${orderId}/status`, {
      method: "PATCH",
      cookie: attendant.cookie,
      body: { status: "DELIVERED" },
    });
    assert(delivered.status === 200 && delivered.data.order.status === "DELIVERED" && Boolean(delivered.data.order.deliveredAt), "Atendente marca pedido como entregue");

    const invalidPayment = await api(`/api/orders/${orderId}/close`, {
      method: "POST",
      cookie: cashier.cookie,
      body: { paymentMethod: "BITCOIN" },
    });
    assert(invalidPayment.status === 422, "Forma de pagamento inválida é rejeitada (422)");

    const closed = await api(`/api/orders/${orderId}/close`, {
      method: "POST",
      cookie: cashier.cookie,
      body: { paymentMethod: "PIX" },
    });
    assert(closed.status === 200 && closed.data.order.status === "CLOSED", "Caixa fecha a comanda");
    assert(closed.data.order.paymentMethod === "PIX" && closed.data.order.total === 86.6, "Fechamento registra forma de pagamento e valor");
    assert(Boolean(closed.data.order.closedAt) && closed.data.order.closedBy?.name === "Caixa", "Fechamento registra horário e usuário do caixa");

    for (const [role, list] of Object.entries(events)) {
      await waitForEvent(
        list,
        (item) => item.event === "order:closed" && item.payload?.order?.id === orderId,
        `order:closed em ${role}`,
      );
    }
    assert(true, "Todos os clientes conectados recebem order:closed");

    const activeAfterClose = await api("/api/orders?scope=active", { cookie: cashier.cookie });
    assert(!activeAfterClose.data.orders.some((order) => order.id === orderId), "Comanda fechada sai da lista de ativas");
    const closedToday = await api("/api/orders?scope=closed-today", { cookie: cashier.cookie });
    assert(closedToday.data.orders.some((order) => order.id === orderId), "Comanda aparece nas fechadas de hoje");

    const kitchenClosedScope = await api("/api/orders?scope=closed-today", { cookie: kitchen.cookie });
    assert(kitchenClosedScope.status === 403, "Cozinha não consulta comandas fechadas (403)");
    const addAfterClose = await api(`/api/orders/${orderId}/items`, {
      method: "POST",
      cookie: attendant.cookie,
      body: { productId: burger.id },
    });
    assert(addAfterClose.status === 409, "Comanda fechada não aceita novos itens (409)");
    const closeAgain = await api(`/api/orders/${orderId}/close`, {
      method: "POST",
      cookie: cashier.cookie,
      body: { paymentMethod: "CASH" },
    });
    assert(closeAgain.status === 409, "Comanda não pode ser fechada duas vezes (409)");

    section("5. Dashboard e relatórios");
    const dashboard = await api("/api/dashboard", { cookie: cashier.cookie });
    assert(dashboard.status === 200, "Caixa acessa o dashboard");
    assert(dashboard.data.dashboard.closedToday >= 1, "Dashboard contabiliza comanda fechada hoje");
    assert(dashboard.data.dashboard.revenueToday >= 86.6, "Dashboard soma o valor vendido hoje");

    const report = await api("/api/reports", { cookie: admin.cookie });
    assert(report.status === 200, "Administrador acessa relatórios");
    assert(report.data.report.summary.closedOrders >= 1, "Relatório contabiliza comandas fechadas");
    assert(report.data.report.summary.revenue >= 86.6, "Relatório soma o faturamento do período");
    const topBurger = report.data.report.topProducts.find((product) => product.productId === burger.id);
    assert(Boolean(topBurger) && topBurger.quantity >= 3, "Relatório ranqueia produtos mais vendidos");
    const pix = report.data.report.paymentMethods.find((item) => item.method === "PIX");
    assert(Boolean(pix) && pix.total >= 86.6, "Relatório agrupa recebimentos por forma de pagamento");
    assert(report.data.report.monthlyRevenue.length === 12, "Relatório retorna 12 meses de faturamento");
    assert(report.data.report.dailyRevenue.length >= 1, "Relatório retorna faturamento diário");

    const invalidRange = await api("/api/reports?from=2026-12-31&to=2026-12-01", { cookie: admin.cookie });
    assert(invalidRange.status === 422, "Período invertido é rejeitado (422)");
    assert((await api("/api/reports", { cookie: cashier.cookie })).status === 403, "Caixa não acessa relatórios (403)");

    section("6. Produtos, categorias e imagens em tempo real");
    const forbiddenProduct = await api("/api/products", {
      method: "POST",
      cookie: attendant.cookie,
      body: { name: "Sem permissão", code: `X${suffix}`, price: 10, categoryId: otherCategory.id, active: true },
    });
    assert(forbiddenProduct.status === 403, "Atendente não cadastra produtos (403)");

    const productCode = `SMK${suffix}`.toUpperCase();
    const createdProduct = await api("/api/products", {
      method: "POST",
      cookie: admin.cookie,
      body: { name: `Produto Smoke ${suffix}`, code: productCode, price: 9.99, categoryId: otherCategory.id, active: true },
    });
    assert(createdProduct.status === 201 && createdProduct.data.product.code === productCode, "Administrador cadastra produto (JSON)");
    assert(createdProduct.data.product.imageUrl === null && createdProduct.data.product.thumbnailUrl === null, "Produto sem imagem recebe imageUrl nulo (placeholder na interface)");
    const simpleProductId = createdProduct.data.product.id;
    trackProduct(createdProduct.data.product);

    await waitForEvent(
      events.attendant,
      (item) => item.event === "catalog:updated" && item.payload?.entity === "product" && item.payload?.action === "created",
      "catalog:updated (produto criado) no atendente",
    );
    assert(true, "Catálogo atualizado é transmitido em tempo real");

    const duplicateCode = await api("/api/products", {
      method: "POST",
      cookie: admin.cookie,
      body: { name: "Código duplicado", code: productCode, price: 5, categoryId: otherCategory.id, active: true },
    });
    assert(duplicateCode.status === 409, "Código de produto duplicado é rejeitado (409)");

    const deactivate = await api(`/api/products/${simpleProductId}`, {
      method: "PATCH",
      cookie: admin.cookie,
      body: { active: false },
    });
    assert(deactivate.status === 200 && deactivate.data.product.active === false, "Administrador desativa produto");
    const activeCatalog = await api("/api/products", { cookie: attendant.cookie });
    assert(!activeCatalog.data.products.some((product) => product.id === simpleProductId), "Produto inativo não aparece para o atendente");

    const attendantEdit = await api(`/api/products/${simpleProductId}`, {
      method: "PATCH",
      cookie: attendant.cookie,
      body: { active: true },
    });
    assert(attendantEdit.status === 403, "Atendente não edita produtos (403)");

    // --- Upload, otimização, troca, remoção e exclusão de imagens ---
    events.attendant.length = 0;
    const mainImageBuffer = await createTestImage("png", 1600, 1200, { r: 249, g: 115, b: 22 });
    const imageProductCode = `IMG${suffix}`.toUpperCase();
    const createWithImage = await apiForm("/api/products", {
      cookie: admin.cookie,
      formData: buildProductFormData({
        name: `Produto Com Foto ${suffix}`,
        code: imageProductCode,
        price: 19.9,
        categoryId: otherCategory.id,
        active: true,
        imageBuffer: mainImageBuffer,
        imageName: "foto.png",
        imageType: "image/png",
      }),
    });
    assert(createWithImage.status === 201, "Administrador cadastra produto com imagem via upload multipart");
    const imageProduct = createWithImage.data.product;
    trackProduct(imageProduct);

    assert(
      /^\/uploads\/products\/[a-f0-9-]+\.webp$/.test(imageProduct.imageUrl ?? ""),
      "Banco/reposta usam caminho público /uploads/products/*.webp",
    );
    assert(
      imageProduct.thumbnailUrl === imageProduct.imageUrl.replace("/products/", "/products/thumbs/"),
      "Thumbnail é derivada do caminho salvo (sem coluna extra no banco)",
    );
    const dbProduct = await prisma.product.findUnique({
      where: { id: imageProduct.id },
      select: { imageUrl: true },
    });
    assert(dbProduct?.imageUrl === imageProduct.imageUrl, "Banco armazena somente o caminho da imagem");

    const mainAsset = await fetchAsset(imageProduct.imageUrl);
    assert(
      mainAsset.status === 200 &&
        mainAsset.contentType === "image/webp" &&
        Boolean(mainAsset.cacheControl?.includes("immutable")),
      "Imagem principal é servida em WebP com cache imutável",
    );
    assert(
      mainAsset.buffer.subarray(0, 4).toString() === "RIFF" &&
        mainAsset.buffer.subarray(8, 12).toString() === "WEBP",
      "Arquivo armazenado é um WebP válido",
    );
    const mainMeta = await sharp(mainAsset.buffer).metadata();
    assert(mainMeta.width === 1200 && mainMeta.height === 900, "Imagem principal é redimensionada proporcionalmente (máx. 1200px)");

    const thumbAsset = await fetchAsset(imageProduct.thumbnailUrl);
    assert(thumbAsset.status === 200 && thumbAsset.contentType === "image/webp", "Miniatura é servida em WebP");
    const thumbMeta = await sharp(thumbAsset.buffer).metadata();
    assert(thumbMeta.width === 480 && thumbMeta.height === 360, "Miniatura é gerada em 4:3 (480x360)");

    await waitForEvent(
      events.attendant,
      (item) => item.event === "catalog:updated" && item.payload?.entity === "product" && item.payload?.action === "created",
      "catalog:updated (produto com imagem) no atendente",
    );
    assert(true, "Produto com imagem é transmitido em tempo real ao atendente");

    const activeWithImage = await api("/api/products", { cookie: attendant.cookie });
    assert(
      Boolean(activeWithImage.data.products.find((product) => product.id === imageProduct.id)?.thumbnailUrl),
      "Listagem do atendente inclui imageUrl e thumbnailUrl",
    );

    const invalidTypeForm = buildProductFormData({
      name: "Arquivo inválido",
      code: `BAD${suffix}`.toUpperCase(),
      price: 10,
      categoryId: otherCategory.id,
      active: true,
      imageBuffer: Buffer.from("isto e um texto"),
      imageName: "arquivo.txt",
      imageType: "text/plain",
    });
    const invalidType = await apiForm("/api/products", { cookie: admin.cookie, formData: invalidTypeForm });
    assert(invalidType.status === 422, "Formato não permitido é rejeitado (422)");

    const fakeImageForm = buildProductFormData({
      name: "Imagem falsa",
      code: `FAKE${suffix}`.toUpperCase(),
      price: 10,
      categoryId: otherCategory.id,
      active: true,
      imageBuffer: Buffer.from("nao sou uma imagem"),
      imageName: "falsa.png",
      imageType: "image/png",
    });
    const fakeImage = await apiForm("/api/products", { cookie: admin.cookie, formData: fakeImageForm });
    assert(fakeImage.status === 422, "Arquivo corrompido com extensão de imagem é rejeitado (422)");

    const bigImageBuffer = Buffer.alloc(5 * 1024 * 1024 + 1, 1);
    const tooLargeForm = buildProductFormData({
      name: "Imagem gigante",
      code: `BIG${suffix}`.toUpperCase(),
      price: 10,
      categoryId: otherCategory.id,
      active: true,
      imageBuffer: bigImageBuffer,
      imageName: "gigante.png",
      imageType: "image/png",
    });
    const tooLarge = await apiForm("/api/products", { cookie: admin.cookie, formData: tooLargeForm });
    assert(tooLarge.status === 413, "Imagem maior que 5 MB é rejeitada (413)");

    const attendantImageChange = await apiForm(`/api/products/${imageProduct.id}`, {
      method: "PATCH",
      cookie: attendant.cookie,
      formData: buildProductFormData({
        name: "Tentativa sem permissão",
        imageBuffer: mainImageBuffer,
        imageName: "foto.png",
        imageType: "image/png",
      }),
    });
    assert(attendantImageChange.status === 403, "Atendente não altera imagem de produto (403)");

    // Troca de imagem (JPEG) -> remove arquivos antigos
    const replacementBuffer = await createTestImage("jpeg", 900, 900, { r: 59, g: 130, b: 246 });
    const oldImageUrl = imageProduct.imageUrl;
    const oldThumbUrl = imageProduct.thumbnailUrl;
    events.attendant.length = 0;
    const replaceImage = await apiForm(`/api/products/${imageProduct.id}`, {
      method: "PATCH",
      cookie: admin.cookie,
      formData: buildProductFormData({
        name: `Produto Com Foto ${suffix}`,
        code: imageProductCode,
        price: 19.9,
        categoryId: otherCategory.id,
        active: true,
        imageBuffer: replacementBuffer,
        imageName: "nova.jpg",
        imageType: "image/jpeg",
      }),
    });
    assert(
      replaceImage.status === 200 && replaceImage.data.product.imageUrl !== oldImageUrl,
      "Troca de imagem salva novo caminho e aceita JPEG",
    );
    const replacedProduct = replaceImage.data.product;
    trackProduct(replacedProduct);
    assert((await fetchAsset(replacedProduct.imageUrl)).status === 200, "Nova imagem fica disponível após a troca");
    assert(
      (await fetchAsset(oldImageUrl)).status === 404 &&
        (await fetchAsset(oldThumbUrl)).status === 404,
      "Imagem antiga e thumbnail são apagados automaticamente na troca",
    );
    await waitForEvent(
      events.attendant,
      (item) => item.event === "catalog:updated" && item.payload?.entity === "product" && item.payload?.action === "updated",
      "catalog:updated (imagem trocada) no atendente",
    );
    assert(true, "Troca de imagem é transmitida em tempo real");

    // Produto vendido não pode ser excluído e mantém a imagem
    const linkedOrderResponse = await api("/api/orders", {
      method: "POST",
      cookie: attendant.cookie,
      body: { customerName: "Teste Imagem", tableNumber: "IMG" },
    });
    assert(linkedOrderResponse.status === 201, "Comanda aberta para testar vínculo com produto");
    const linkedOrderId = linkedOrderResponse.data.order.id;
    created.orderIds.push(linkedOrderId);

    const addLinkedItem = await api(`/api/orders/${linkedOrderId}/items`, {
      method: "POST",
      cookie: attendant.cookie,
      body: { productId: imageProduct.id },
    });
    assert(
      addLinkedItem.status === 201 && addLinkedItem.data.order.items[0].thumbnailUrl === replacedProduct.thumbnailUrl,
      "Item da comanda inclui a imagem atual do produto",
    );

    const deleteInUse = await api(`/api/products/${imageProduct.id}`, {
      method: "DELETE",
      cookie: admin.cookie,
    });
    assert(
      deleteInUse.status === 409 && deleteInUse.data?.code === "PRODUCT_HAS_ORDERS",
      "Produto com vendas registradas não pode ser excluído (409)",
    );
    assert((await fetchAsset(replacedProduct.imageUrl)).status === 200, "Imagem permanece intacta quando a exclusão é bloqueada");

    // Remoção da imagem
    events.attendant.length = 0;
    const removeImageForm = new FormData();
    removeImageForm.append("removeImage", "true");
    const removeImage = await apiForm(`/api/products/${imageProduct.id}`, {
      method: "PATCH",
      cookie: admin.cookie,
      formData: removeImageForm,
    });
    assert(
      removeImage.status === 200 &&
        removeImage.data.product.imageUrl === null &&
        removeImage.data.product.thumbnailUrl === null,
      "Remoção de imagem limpa imageUrl do produto",
    );
    assert((await fetchAsset(replacedProduct.imageUrl)).status === 404, "Arquivo da imagem é apagado ao remover a imagem");
    await waitForEvent(
      events.attendant,
      (item) => item.event === "catalog:updated" && item.payload?.entity === "product" && item.payload?.action === "updated",
      "catalog:updated (imagem removida) no atendente",
    );
    assert(true, "Remoção de imagem é transmitida em tempo real");

    // Exclusão de produto sem vendas -> remove imagem do armazenamento
    const deleteImageBuffer = await createTestImage("webp", 800, 600, { r: 16, g: 185, b: 129 });
    const deleteCandidateResponse = await apiForm("/api/products", {
      cookie: admin.cookie,
      formData: buildProductFormData({
        name: `Produto Excluir ${suffix}`,
        code: `DEL${suffix}`.toUpperCase(),
        price: 7.5,
        categoryId: otherCategory.id,
        active: true,
        imageBuffer: deleteImageBuffer,
        imageName: "excluir.webp",
        imageType: "image/webp",
      }),
    });
    assert(deleteCandidateResponse.status === 201, "Produto com imagem WEBP é cadastrado");
    const deleteCandidate = deleteCandidateResponse.data.product;
    trackProduct(deleteCandidate);
    const deleteCandidateMainUrl = deleteCandidate.imageUrl;
    const deleteCandidateThumbUrl = deleteCandidate.thumbnailUrl;

    events.attendant.length = 0;
    const deleteCandidateResult = await api(`/api/products/${deleteCandidate.id}`, {
      method: "DELETE",
      cookie: admin.cookie,
    });
    assert(deleteCandidateResult.status === 200, "Administrador exclui produto sem vendas");
    assert(
      (await fetchAsset(deleteCandidateMainUrl)).status === 404 &&
        (await fetchAsset(deleteCandidateThumbUrl)).status === 404,
      "Imagem e thumbnail são apagadas ao excluir o produto",
    );
    assert(
      (await prisma.product.findUnique({ where: { id: deleteCandidate.id } })) === null,
      "Produto excluído é removido do banco",
    );
    await waitForEvent(
      events.attendant,
      (item) => item.event === "catalog:updated" && item.payload?.entity === "product" && item.payload?.action === "deleted",
      "catalog:updated (produto excluído) no atendente",
    );
    assert(true, "Exclusão de produto é transmitida em tempo real");

    const categoryName = `Smoke ${suffix}`;
    const createdCategory = await api("/api/categories", {
      method: "POST",
      cookie: admin.cookie,
      body: { name: categoryName },
    });
    assert(createdCategory.status === 201, "Administrador cria categoria");
    created.categoryId = createdCategory.data.category.id;

    const duplicateCategory = await api("/api/categories", {
      method: "POST",
      cookie: admin.cookie,
      body: { name: categoryName.toUpperCase() },
    });
    assert(duplicateCategory.status === 409, "Categoria duplicada é rejeitada (409)");

    const deleteUsedCategory = await api(`/api/categories/${createdCategory.data.category.id}`, {
      method: "DELETE",
      cookie: admin.cookie,
    });
    assert(deleteUsedCategory.status === 200, "Categoria vazia pode ser excluída");

    const deleteSeedCategory = await api(`/api/categories/${otherCategory.id}`, {
      method: "DELETE",
      cookie: admin.cookie,
    });
    assert(deleteSeedCategory.status === 409, "Categoria com produtos não pode ser excluída (409)");

    section("7. Usuários e revogação de acesso");
    const username = `smoke_${suffix}`;
    const createUser = await api("/api/users", {
      method: "POST",
      cookie: admin.cookie,
      body: { name: "Usuário Smoke", username, password: "smoke123", role: "ATTENDANT", active: true },
    });
    assert(createUser.status === 201 && createUser.data.user.username === username, "Administrador cria usuário");
    created.userId = createUser.data.user.id;

    const duplicateUser = await api("/api/users", {
      method: "POST",
      cookie: admin.cookie,
      body: { name: "Duplicado", username, password: "smoke123", role: "ATTENDANT", active: true },
    });
    assert(duplicateUser.status === 409, "Nome de usuário duplicado é rejeitado (409)");

    const newUserLogin = await login(username, "smoke123");
    assert(newUserLogin.user.role === "ATTENDANT", "Usuário criado consegue fazer login");
    sockets.newUser = await connectSocket(newUserLogin.cookie);
    let newUserDisconnected = false;
    sockets.newUser.once("disconnect", () => {
      newUserDisconnected = true;
    });
    assert(sockets.newUser.connected, "Novo usuário conecta ao Socket.IO");

    const selfDeactivate = await api(`/api/users/${admin.user.id}`, {
      method: "PATCH",
      cookie: admin.cookie,
      body: { active: false },
    });
    assert(selfDeactivate.status === 422, "Administrador não consegue desativar o próprio usuário (422)");

    const deactivateUser = await api(`/api/users/${created.userId}`, {
      method: "PATCH",
      cookie: admin.cookie,
      body: { active: false },
    });
    assert(deactivateUser.status === 200 && deactivateUser.data.user.active === false, "Administrador desativa usuário");

    await waitForEvent(
      events.admin,
      (item) => item.event === "users:updated",
      "users:updated no administrador",
    );
    assert(true, "Equipe recebe users:updated em tempo real");

    await sleep(300);
    assert(newUserDisconnected, "Sessão em tempo real do usuário desativado é encerrada");

    const deactivatedLogin = await api("/api/auth/login", {
      method: "POST",
      body: { username, password: "smoke123" },
    });
    assert(deactivatedLogin.status === 401, "Usuário desativado não consegue entrar (401)");

    const oldSessionOrders = await api("/api/orders", { cookie: newUserLogin.cookie });
    assert(oldSessionOrders.status === 401, "Sessão antiga de usuário desativado é rejeitada (401)");

    section("8. Logout");
    const logout = await fetch(`${BASE_URL}/api/auth/logout`, {
      method: "POST",
      headers: { Cookie: cashier.cookie },
    });
    const logoutCookies = logout.headers.getSetCookie?.() ?? [];
    assert(logout.status === 200 && logoutCookies.some((item) => item.includes("comanda_session=;") || item.includes("Max-Age=0")), "Logout limpa o cookie de sessão");

    console.log(`\nSmoke test concluído com sucesso: ${passed} verificações.`);
  } finally {
    for (const socket of Object.values(sockets)) {
      if (socket && socket.connected) socket.close();
    }
    await cleanup();
  }
}

main().catch(async (error) => {
  console.error(`\nSmoke test falhou: ${error.message}`);
  if (error.stack) console.error(error.stack.split("\n").slice(1, 4).join("\n"));
  process.exitCode = 1;
});
