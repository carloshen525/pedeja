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
const testStart = new Date();

const MASTER_EMAIL = (process.env.SEED_MASTER_EMAIL || "master@pedeja.com").toLowerCase();
const MASTER_PASSWORD = process.env.SEED_MASTER_PASSWORD || "master123";
const DEFAULT_COMPANY_ID = "company_default";

const created = {
  planId: null,
  companyId: null,
  logoUrls: [],
};

let passed = 0;

function assert(condition, message) {
  if (!condition) throw new Error(`ASSERTIVA FALHOU: ${message}`);
  passed += 1;
  console.log(`  [ok] ${message}`);
}

function section(title) {
  console.log(`\n${title}`);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function dateOnly(offsetDays = 0) {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  const pad = (value) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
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

function getCookie(response, name) {
  const cookies =
    typeof response.headers.getSetCookie === "function"
      ? response.headers.getSetCookie()
      : [response.headers.get("set-cookie")].filter(Boolean);
  const match = cookies.find((item) => item.startsWith(`${name}=`));
  return match ? match.split(";")[0] : null;
}

async function api(pathname, { method = "GET", cookie, body } = {}) {
  const response = await fetch(`${BASE_URL}${pathname}`, {
    method,
    headers: {
      ...(cookie ? { Cookie: cookie } : {}),
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  return { status: response.status, data: await readJson(response) };
}

async function apiForm(pathname, { method = "POST", cookie, formData } = {}) {
  const response = await fetch(`${BASE_URL}${pathname}`, {
    method,
    headers: { ...(cookie ? { Cookie: cookie } : {}) },
    body: formData,
  });
  return { status: response.status, data: await readJson(response) };
}

async function loginTenant(username, password) {
  const response = await fetch(`${BASE_URL}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password }),
  });
  const data = await readJson(response);
  return {
    status: response.status,
    data,
    cookie: getCookie(response, "comanda_session"),
  };
}

async function loginAdmin(email, password) {
  const response = await fetch(`${BASE_URL}/api/admin/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const data = await readJson(response);
  return {
    status: response.status,
    data,
    cookie: getCookie(response, "pedeja_admin_session"),
  };
}

function connectSocket(cookie, mode = "tenant") {
  return new Promise((resolve, reject) => {
    const socket = io(BASE_URL, {
      path: "/socket.io",
      transports: ["websocket"],
      extraHeaders: cookie ? { Cookie: cookie } : {},
      auth: mode === "admin" ? { mode: "admin" } : undefined,
      reconnection: false,
      forceNew: true,
      timeout: 6000,
    });
    const timer = setTimeout(() => {
      socket.close();
      reject(new Error(`Timeout ao conectar socket (${mode}).`));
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
    `Timeout aguardando "${description}". Eventos: ${
      events.map((item) => item.event).join(", ") || "nenhum"
    }`,
  );
}

function getUploadRoot() {
  const configured = process.env.UPLOAD_DIR?.trim() || "uploads";
  return path.isAbsolute(configured)
    ? configured
    : path.resolve(process.cwd(), configured);
}

async function cleanup() {
  console.log("\nLimpeza dos dados de teste do Painel Master");
  try {
    if (created.companyId) {
      const company = await prisma.company.findUnique({
        where: { id: created.companyId },
        select: { logoUrl: true },
      });
      if (company?.logoUrl) created.logoUrls.push(company.logoUrl);

      await prisma.orderItem.deleteMany({ where: { companyId: created.companyId } });
      await prisma.order.deleteMany({ where: { companyId: created.companyId } });
      await prisma.product.deleteMany({ where: { companyId: created.companyId } });
      await prisma.category.deleteMany({ where: { companyId: created.companyId } });
      await prisma.auditLog.deleteMany({ where: { companyId: created.companyId } });
      await prisma.user.deleteMany({ where: { companyId: created.companyId } });
      await prisma.company.deleteMany({ where: { id: created.companyId } });
    }
    if (created.planId) {
      await prisma.plan.deleteMany({ where: { id: created.planId } });
    }
    await prisma.auditLog.deleteMany({
      where: {
        createdAt: { gte: testStart },
        actorEmail: MASTER_EMAIL,
      },
    });
    for (const logoUrl of created.logoUrls) {
      const match = /^\/uploads\/(companies|platform)\/([A-Za-z0-9-]+\.webp)$/.exec(
        logoUrl,
      );
      if (!match) continue;
      await unlink(path.join(getUploadRoot(), match[1], match[2])).catch(() => undefined);
    }
    console.log("  [ok] Dados de teste do painel removidos");
  } catch (error) {
    console.error("  [aviso] Falha na limpeza do teste master:", error);
  } finally {
    await prisma.$disconnect();
  }
}

async function run() {
  console.log(`Smoke test do Painel Master PedeJá em ${BASE_URL}`);
  const sockets = [];

  try {
    section("1. Autenticação e proteção do Painel Master");
    const health = await api("/api/health");
    assert(health.status === 200 && health.data?.status === "ok", "Health check responde 200");

    const unauthDashboard = await api("/api/admin/dashboard");
    assert(unauthDashboard.status === 401, "API administrativa sem sessão retorna 401");

    const badAdminLogin = await loginAdmin(MASTER_EMAIL, "senha-errada");
    assert(badAdminLogin.status === 401, "Login master com senha incorreta retorna 401");

    const master = await loginAdmin(MASTER_EMAIL, MASTER_PASSWORD);
    assert(master.status === 200 && master.data?.user?.role === "SUPER_ADMIN", "Login master por email e senha funciona");
    assert(Boolean(master.cookie), "Cookie de sessão administrativa é emitido");
    const adminCookie = master.cookie;

    const meAdmin = await api("/api/admin/auth/me", { cookie: adminCookie });
    assert(meAdmin.status === 200 && meAdmin.data?.user?.email === MASTER_EMAIL, "Sessão administrativa retorna o master autenticado");

    const masterTenantLogin = await loginTenant(process.env.SEED_MASTER_USERNAME || "master", MASTER_PASSWORD);
    assert(masterTenantLogin.status === 403 && masterTenantLogin.data?.code === "USE_ADMIN_LOGIN", "Super Admin não entra pela tela de login comum (403)");

    const tenantAdmin = await loginTenant("admin", process.env.SEED_ADMIN_PASSWORD || "admin123");
    assert(tenantAdmin.status === 200 && tenantAdmin.data?.user?.companyId === DEFAULT_COMPANY_ID, "Administrador da empresa padrão continua fazendo login");
    const defaultCookie = tenantAdmin.cookie;

    for (const pathname of ["/api/admin/dashboard", "/api/admin/companies", "/api/admin/users", "/api/admin/plans", "/api/admin/audit-logs", "/api/admin/settings", "/api/admin/auth/me"]) {
      const response = await api(pathname, { cookie: defaultCookie });
      assert(response.status === 401, `Usuário comum não acessa ${pathname} (401)`);
    }

    const masterOnTenantApi = await api("/api/orders", { cookie: adminCookie });
    assert(masterOnTenantApi.status === 401, "Master sem impersonação não acessa APIs de empresa (401)");

    section("2. Dashboard, planos, configurações e branding");
    const dashboardInitial = await api("/api/admin/dashboard", { cookie: adminCookie });
    assert(dashboardInitial.status === 200, "Master acessa o dashboard administrativo");
    const dashInitial = dashboardInitial.data.dashboard;
    assert(dashInitial.totals.companies >= 1 && dashInitial.totals.users >= 4, "Dashboard contabiliza empresas e usuários existentes");
    assert(dashInitial.totals.products >= 20, "Dashboard contabiliza produtos existentes");
    assert(dashInitial.charts.companyGrowth.length === 12, "Gráfico de crescimento possui 12 meses");
    assert(dashInitial.charts.ordersByDay.length === 14 && dashInitial.charts.activity.length === 14, "Gráficos de pedidos e atividade possuem 14 dias");

    const plansInitial = await api("/api/admin/plans", { cookie: adminCookie });
    assert(plansInitial.status === 200 && plansInitial.data.plans.length >= 3, "Planos Básico, Premium e Enterprise estão disponíveis");
    assert(plansInitial.data.plans.some((plan) => plan.name === "Enterprise" && plan.maxUsers === null), "Plano Enterprise permite usuários ilimitados");

    const settingsInitial = await api("/api/admin/settings", { cookie: adminCookie });
    assert(settingsInitial.status === 200 && settingsInitial.data.settings.platformName === "PedeJá", "Configurações da plataforma estão disponíveis");
    const publicBranding = await api("/api/platform/branding");
    assert(publicBranding.status === 200 && publicBranding.data?.branding?.platformName === "PedeJá", "Branding público é acessível sem autenticação");

    const tenantOrders = await api("/api/orders?scope=all", { cookie: defaultCookie });
    assert(tenantOrders.status === 200 && tenantOrders.data.orders.length >= 1, "Empresa padrão mantém suas comandas após a migração");
    const defaultOrderId = tenantOrders.data.orders[0].id;
    const tenantProducts = await api("/api/products?all=1", { cookie: defaultCookie });
    const defaultProduct = tenantProducts.data.products.find((product) => product.code === "L001");
    assert(Boolean(defaultProduct), "Empresa padrão mantém seus produtos após a migração");
    const defaultCategories = await api("/api/categories", { cookie: defaultCookie });
    const defaultCategoryId = defaultCategories.data.categories.find((category) => category.name === "Outros")?.id;
    assert(Boolean(defaultCategoryId), "Empresa padrão mantém suas categorias após a migração");

    section("3. Planos: criação e edição");
    const planName = `Teste Master ${suffix}`;
    const createdPlan = await api("/api/admin/plans", {
      method: "POST",
      cookie: adminCookie,
      body: {
        name: planName,
        description: "Plano para testes de limite",
        monthlyPrice: 149.9,
        maxUsers: 1,
        maxProducts: 1,
        features: ["Um usuário", "Um produto"],
        active: true,
      },
    });
    assert(createdPlan.status === 201 && createdPlan.data.plan.maxUsers === 1 && createdPlan.data.plan.maxProducts === 1, "Master cria plano com limites");
    created.planId = createdPlan.data.plan.id;

    const duplicatePlan = await api("/api/admin/plans", {
      method: "POST",
      cookie: adminCookie,
      body: { name: planName.toUpperCase(), monthlyPrice: 10, features: [], active: true },
    });
    assert(duplicatePlan.status === 409, "Nome de plano duplicado é rejeitado (409)");

    const updatedPlan = await api(`/api/admin/plans/${created.planId}`, {
      method: "PATCH",
      cookie: adminCookie,
      body: { description: "Plano de teste atualizado", features: ["Um usuário", "Um produto", "Suporte"] },
    });
    assert(updatedPlan.status === 200 && updatedPlan.data.plan.features.length === 3, "Master edita plano e recursos");

    section("4. Empresas: criação com logo, login e isolamento");
    const companyName = `Empresa Teste ${suffix}`;
    const companyEmail = `empresa_${suffix}@teste.local`;
    const companyAdminUsername = `emp_${suffix}`;
    const companyAdminEmail = `admin_emp_${suffix}@teste.local`;
    const companyAdminPassword = "empresa123";

    const logoPng = await sharp({
      create: { width: 480, height: 480, channels: 3, background: { r: 37, g: 99, b: 235 } },
    })
      .png()
      .toBuffer();

    const companyForm = new FormData();
    companyForm.append("name", companyName);
    companyForm.append("responsibleName", "Responsável Teste");
    companyForm.append("email", companyEmail);
    companyForm.append("phone", "(11) 98888-7777");
    companyForm.append("planId", created.planId);
    companyForm.append("status", "ACTIVE");
    companyForm.append("subscriptionStatus", "ACTIVE");
    companyForm.append("subscriptionStartDate", dateOnly(0));
    companyForm.append("subscriptionEndDate", dateOnly(30));
    companyForm.append("adminUsername", companyAdminUsername);
    companyForm.append("adminEmail", companyAdminEmail);
    companyForm.append("adminPassword", companyAdminPassword);
    companyForm.append("logo", new Blob([logoPng], { type: "image/png" }), "logo.png");

    const createdCompany = await apiForm("/api/admin/companies", {
      cookie: adminCookie,
      formData: companyForm,
    });
    assert(createdCompany.status === 201, "Master cadastra empresa com logo e acesso inicial");
    const company = createdCompany.data.company;
    created.companyId = company.id;
    if (company.logoUrl) created.logoUrls.push(company.logoUrl);
    assert(company.plan?.id === created.planId && company.status === "ACTIVE" && company.subscriptionStatus === "ACTIVE", "Empresa criada com plano, status e assinatura corretos");
    assert(company.counts.users === 1 && company.counts.products === 0 && company.counts.orders === 0, "Empresa nova começa com um administrador e sem dados");
    assert(/^\/uploads\/companies\/[a-f0-9-]+\.webp$/.test(company.logoUrl ?? ""), "Logo da empresa é armazenado em /uploads/companies/*.webp");
    const logoAsset = await fetch(`${BASE_URL}${company.logoUrl}`);
    assert(logoAsset.status === 200 && logoAsset.headers.get("content-type") === "image/webp", "Logo da empresa é servido publicamente em WebP");

    const listCreated = await api(`/api/admin/companies?search=${encodeURIComponent(companyName)}`, { cookie: adminCookie });
    assert(listCreated.status === 200 && listCreated.data.items.some((item) => item.id === company.id), "Busca de empresas encontra a empresa criada");
    assert(Boolean(listCreated.data.pagination?.pageSize), "Listagem de empresas retorna paginação");

    const companyAdminLogin = await loginTenant(companyAdminUsername, companyAdminPassword);
    assert(companyAdminLogin.status === 200 && companyAdminLogin.data.user.companyId === company.id, "Administrador da nova empresa faz login no ambiente isolado");
    assert(companyAdminLogin.data.user.companyName === companyName && companyAdminLogin.data.user.role === "ADMIN", "Sessão da empresa traz empresa e perfil corretos");
    const companyCookie = companyAdminLogin.cookie;

    const companyOrdersEmpty = await api("/api/orders?scope=all", { cookie: companyCookie });
    const companyProductsEmpty = await api("/api/products?all=1", { cookie: companyCookie });
    const companyCategoriesEmpty = await api("/api/categories", { cookie: companyCookie });
    const companyUsersEmpty = await api("/api/users", { cookie: companyCookie });
    assert(companyOrdersEmpty.data.orders.length === 0 && companyProductsEmpty.data.products.length === 0 && companyCategoriesEmpty.data.categories.length === 0, "Empresa nova não enxerga dados da empresa padrão");
    assert(companyUsersEmpty.data.users.length === 1 && companyUsersEmpty.data.users[0].username === companyAdminUsername, "Empresa nova enxerga somente seus próprios usuários");

    const crossOrder = await api(`/api/orders/${defaultOrderId}`, { cookie: companyCookie });
    const crossAddItem = await api(`/api/orders/${defaultOrderId}/items`, {
      method: "POST",
      cookie: companyCookie,
      body: { productId: defaultProduct.id },
    });
    const crossStatus = await api(`/api/orders/${defaultOrderId}/status`, {
      method: "PATCH",
      cookie: companyCookie,
      body: { status: "PREPARING" },
    });
    const crossClose = await api(`/api/orders/${defaultOrderId}/close`, {
      method: "POST",
      cookie: companyCookie,
      body: { paymentMethod: "PIX" },
    });
    assert(crossOrder.status === 404 && crossAddItem.status === 404 && crossStatus.status === 404 && crossClose.status === 404, "Empresa B não acessa, altera nem fecha comandas da empresa A (404)");

    const crossProductUpdate = await api(`/api/products/${defaultProduct.id}`, {
      method: "PATCH",
      cookie: companyCookie,
      body: { name: "Hackeado" },
    });
    const crossProductDelete = await api(`/api/products/${defaultProduct.id}`, {
      method: "DELETE",
      cookie: companyCookie,
    });
    const crossCategoryDelete = await api(`/api/categories/${defaultCategoryId}`, {
      method: "DELETE",
      cookie: companyCookie,
    });
    const crossUserUpdate = await api(`/api/users/${tenantAdmin.data.user.id}`, {
      method: "PATCH",
      cookie: companyCookie,
      body: { name: "Hackeado" },
    });
    assert(crossProductUpdate.status === 404 && crossProductDelete.status === 404 && crossCategoryDelete.status === 404 && crossUserUpdate.status === 404, "Empresa B não altera produtos, categorias ou usuários da empresa A (404)");

    section("5. Limites do plano e dados da empresa B");
    const categoryB = await api("/api/categories", {
      method: "POST",
      cookie: companyCookie,
      body: { name: "Lanches B" },
    });
    assert(categoryB.status === 201, "Empresa B cria sua própria categoria");
    const categoryBId = categoryB.data.category.id;

    const productB1 = await api("/api/products", {
      method: "POST",
      cookie: companyCookie,
      body: { name: "Produto B1", code: "L001", price: 19.9, categoryId: categoryBId, active: true },
    });
    assert(productB1.status === 201, "Empresa B usa o mesmo código L001 da empresa A sem conflito");
    const productB1Id = productB1.data.product.id;

    const productB2 = await api("/api/products", {
      method: "POST",
      cookie: companyCookie,
      body: { name: "Produto B2", code: "B002", price: 10, categoryId: categoryBId, active: true },
    });
    assert(productB2.status === 409 && productB2.data?.code === "PLAN_LIMIT_REACHED", "Limite de produtos do plano é aplicado (409 PLAN_LIMIT_REACHED)");

    const extraUserB = await api("/api/users", {
      method: "POST",
      cookie: companyCookie,
      body: { name: "Usuário Extra B", username: `extra_${suffix}`, email: `extra_${suffix}@teste.local`, password: "extra123", role: "ATTENDANT", active: true },
    });
    assert(extraUserB.status === 409 && extraUserB.data?.code === "PLAN_LIMIT_REACHED", "Limite de usuários do plano é aplicado (409 PLAN_LIMIT_REACHED)");

    const defaultProductsAfterB = await api("/api/products?all=1", { cookie: defaultCookie });
    assert(!defaultProductsAfterB.data.products.some((product) => product.id === productB1Id), "Empresa A não enxerga produtos da empresa B");

    section("6. Tempo real isolado por empresa");
    const defaultSocket = await connectSocket(defaultCookie, "tenant");
    const companySocket = await connectSocket(companyCookie, "tenant");
    const adminSocket = await connectSocket(adminCookie, "admin");
    sockets.push(defaultSocket, companySocket, adminSocket);
    const defaultEvents = trackEvents(defaultSocket);
    const companyEvents = trackEvents(companySocket);
    const adminEvents = trackEvents(adminSocket);

    defaultEvents.length = 0;
    companyEvents.length = 0;
    adminEvents.length = 0;

    const orderB = await api("/api/orders", {
      method: "POST",
      cookie: companyCookie,
      body: { customerName: "Cliente B", tableNumber: "B1" },
    });
    assert(orderB.status === 201 && orderB.data.order.companyId === company.id, "Empresa B abre comanda vinculada à sua empresa");
    const orderBId = orderB.data.order.id;

    await waitForEvent(
      companyEvents,
      (item) => item.event === "order:created" && item.payload?.order?.id === orderBId,
      "order:created na empresa B",
    );
    assert(true, "Socket da empresa B recebe eventos da própria empresa");
    await waitForEvent(
      adminEvents,
      (item) => item.event === "admin:activity" && item.payload?.companyId === company.id,
      "admin:activity no socket master",
    );
    assert(true, "Socket master recebe atividade administrativa em tempo real");

    const addItemB = await api(`/api/orders/${orderBId}/items`, {
      method: "POST",
      cookie: companyCookie,
      body: { productId: productB1Id },
    });
    assert(addItemB.status === 201 && addItemB.data.order.total === 19.9, "Empresa B lança item e recalcula total");
    await sleep(450);
    assert(
      !defaultEvents.some(
        (item) =>
          (item.event === "order:created" && item.payload?.order?.id === orderBId) ||
          (item.event === "order:updated" && item.payload?.order?.id === orderBId),
      ),
      "Eventos da empresa B não vazam para o socket da empresa A",
    );

    section("7. Entrar como empresa (impersonação) e auditoria");
    const impersonate = await fetch(`${BASE_URL}/api/admin/companies/${company.id}/impersonate`, {
      method: "POST",
      headers: { Cookie: adminCookie },
    });
    const impersonateData = await readJson(impersonate);
    const impersonationCookie = getCookie(impersonate, "comanda_session");
    assert(impersonate.status === 200 && impersonateData?.redirectTo === "/dashboard" && Boolean(impersonationCookie), "Master entra como empresa sem pedir senha");

    const impersonatedMe = await api("/api/auth/me", { cookie: impersonationCookie });
    assert(impersonatedMe.status === 200 && impersonatedMe.data.user.impersonating === true && impersonatedMe.data.user.companyId === company.id && impersonatedMe.data.user.role === "ADMIN", "Sessão impersonada tem empresa correta, perfil ADMIN e aviso de impersonação");
    assert(impersonatedMe.data.user.actorName === master.data.user.name, "Sessão impersonada identifica o master responsável");

    const impersonatedOrders = await api("/api/orders?scope=all", { cookie: impersonationCookie });
    assert(impersonatedOrders.status === 200 && impersonatedOrders.data.orders.some((order) => order.id === orderBId), "Master impersonando acessa as comandas da empresa B");
    assert(!impersonatedOrders.data.orders.some((order) => order.id === defaultOrderId), "Master impersonando não vê comandas de outras empresas");
    const impersonatedCross = await api(`/api/orders/${defaultOrderId}`, { cookie: impersonationCookie });
    assert(impersonatedCross.status === 404, "Impersonação permanece isolada na empresa escolhida");

    const impersonatedSocket = await connectSocket(impersonationCookie, "tenant");
    sockets.push(impersonatedSocket);
    const impersonatedEvents = trackEvents(impersonatedSocket);
    const impersonatedCategory = await api("/api/categories", {
      method: "POST",
      cookie: impersonationCookie,
      body: { name: "Suporte B" },
    });
    assert(impersonatedCategory.status === 201, "Master impersonando pode dar suporte criando dados na empresa");
    await waitForEvent(
      companyEvents,
      (item) => item.event === "catalog:updated" && item.payload?.entity === "category" && item.payload?.action === "created",
      "catalog:updated para empresa B após ação impersonada",
    );
    await waitForEvent(
      impersonatedEvents,
      (item) => item.event === "catalog:updated" && item.payload?.action === "created",
      "evento na sessão impersonada",
    );
    assert(true, "Ações de suporte são propagadas em tempo real para a empresa");

    const exitResponse = await fetch(`${BASE_URL}/api/admin/impersonation/exit`, {
      method: "POST",
      headers: { Cookie: impersonationCookie },
    });
    const exitData = await readJson(exitResponse);
    const clearedCookie = getCookie(exitResponse, "comanda_session");
    assert(exitResponse.status === 200 && exitData?.redirectTo === "/admin/dashboard", "Voltar ao Painel Master retorna redirecionamento");
    assert(clearedCookie === "comanda_session=", "Voltar ao Painel Master limpa o cookie da empresa");

    const afterExitOrders = await api("/api/orders", { cookie: "" });
    assert(afterExitOrders.status === 401, "Sem cookie de empresa, APIs da empresa ficam inacessíveis");

    const adminStillLogged = await api("/api/admin/companies/options", { cookie: adminCookie });
    assert(adminStillLogged.status === 200, "Sessão master permanece ativa após voltar ao painel");

    const logsB = await api(`/api/admin/audit-logs?companyId=${company.id}&pageSize=50`, { cookie: adminCookie });
    assert(logsB.status === 200, "Logs administrativos podem ser filtrados por empresa");
    const actionsB = logsB.data.items.map((log) => log.action);
    assert(actionsB.includes("company.created"), "Auditoria registra criação da empresa");
    assert(actionsB.includes("company.impersonated"), "Auditoria registra entrada como empresa");
    assert(actionsB.includes("company.impersonation_exited"), "Auditoria registra retorno ao painel master");

    const masterLogs = await api("/api/admin/audit-logs?pageSize=50", { cookie: adminCookie });
    const actionsAll = masterLogs.data.items.map((log) => log.action);
    assert(actionsAll.includes("admin.login"), "Auditoria registra login administrativo");
    assert(actionsAll.includes("plan.created") && actionsAll.includes("plan.updated"), "Auditoria registra criação e alteração de plano");

    section("8. Bloqueio, assinatura, edição e logo da empresa");
    const blockCompany = await api(`/api/admin/companies/${company.id}`, {
      method: "PATCH",
      cookie: adminCookie,
      body: { status: "BLOCKED" },
    });
    assert(blockCompany.status === 200 && blockCompany.data.company.status === "BLOCKED", "Master bloqueia empresa");

    const blockedLogin = await loginTenant(companyAdminUsername, companyAdminPassword);
    assert(blockedLogin.status === 403 && blockedLogin.data?.code === "COMPANY_BLOCKED", "Empresa bloqueada não permite login (403)");
    const blockedExistingSession = await api("/api/orders", { cookie: companyCookie });
    assert(blockedExistingSession.status === 401, "Sessão aberta de empresa bloqueada é rejeitada (401)");
    await sleep(400);
    assert(defaultSocket.connected, "Bloqueio da empresa B não afeta a empresa A");
    assert(!companySocket.connected, "Sockets da empresa bloqueada são desconectados");

    const supportImpersonation = await fetch(`${BASE_URL}/api/admin/companies/${company.id}/impersonate`, {
      method: "POST",
      headers: { Cookie: adminCookie },
    });
    const supportCookie = getCookie(supportImpersonation, "comanda_session");
    const supportAccess = await api(`/api/orders/${orderBId}`, { cookie: supportCookie });
    assert(supportImpersonation.status === 200 && supportAccess.status === 200, "Master pode impersonar empresa bloqueada para suporte");
    await fetch(`${BASE_URL}/api/admin/impersonation/exit`, { method: "POST", headers: { Cookie: supportCookie } });

    const reactivate = await api(`/api/admin/companies/${company.id}`, {
      method: "PATCH",
      cookie: adminCookie,
      body: { status: "ACTIVE" },
    });
    assert(reactivate.status === 200 && reactivate.data.company.status === "ACTIVE", "Master reativa empresa");
    const afterReactivateLogin = await loginTenant(companyAdminUsername, companyAdminPassword);
    assert(afterReactivateLogin.status === 200, "Empresa reativada volta a permitir login");
    const activeCompanyCookie = afterReactivateLogin.cookie;

    const suspendSubscription = await api(`/api/admin/companies/${company.id}`, {
      method: "PATCH",
      cookie: adminCookie,
      body: { subscriptionStatus: "SUSPENDED" },
    });
    assert(suspendSubscription.status === 200 && suspendSubscription.data.company.subscriptionStatus === "SUSPENDED", "Master altera status da assinatura");
    const suspendedLogin = await loginTenant(companyAdminUsername, companyAdminPassword);
    assert(suspendedLogin.status === 403, "Assinatura suspensa bloqueia o acesso da empresa (403)");
    await api(`/api/admin/companies/${company.id}`, {
      method: "PATCH",
      cookie: adminCookie,
      body: { subscriptionStatus: "ACTIVE" },
    });

    const renamedCompany = `${companyName} Editada`;
    const editCompany = await api(`/api/admin/companies/${company.id}`, {
      method: "PATCH",
      cookie: adminCookie,
      body: { name: renamedCompany, phone: "(11) 97777-6666", responsibleName: "Responsável Editado" },
    });
    assert(editCompany.status === 200 && editCompany.data.company.name === renamedCompany, "Master edita dados da empresa");

    const oldLogoUrl = company.logoUrl;
    const newLogoPng = await sharp({
      create: { width: 480, height: 480, channels: 3, background: { r: 5, g: 150, b: 105 } },
    })
      .webp()
      .toBuffer();
    const replaceLogoForm = new FormData();
    replaceLogoForm.append("name", renamedCompany);
    replaceLogoForm.append("logo", new Blob([newLogoPng], { type: "image/webp" }), "novo.webp");
    const replacedLogo = await apiForm(`/api/admin/companies/${company.id}`, {
      method: "PATCH",
      cookie: adminCookie,
      formData: replaceLogoForm,
    });
    assert(replacedLogo.status === 200 && replacedLogo.data.company.logoUrl !== oldLogoUrl, "Troca de logo da empresa salva novo arquivo");
    created.logoUrls.push(replacedLogo.data.company.logoUrl);
    assert((await fetch(`${BASE_URL}${oldLogoUrl}`)).status === 404, "Logo antigo da empresa é removido");
    assert((await fetch(`${BASE_URL}${replacedLogo.data.company.logoUrl}`)).status === 200, "Novo logo da empresa fica disponível");

    const removeLogoForm = new FormData();
    removeLogoForm.append("removeLogo", "true");
    const removedLogo = await apiForm(`/api/admin/companies/${company.id}`, {
      method: "PATCH",
      cookie: adminCookie,
      formData: removeLogoForm,
    });
    assert(removedLogo.status === 200 && removedLogo.data.company.logoUrl === null, "Remoção de logo limpa o campo da empresa");
    assert((await fetch(`${BASE_URL}${replacedLogo.data.company.logoUrl}`)).status === 404, "Arquivo do logo é apagado ao remover");

    section("9. Usuários das empresas e permissões");
    const upgradePlan = await api(`/api/admin/plans/${created.planId}`, {
      method: "PATCH",
      cookie: adminCookie,
      body: { maxUsers: 2 },
    });
    assert(upgradePlan.status === 200 && upgradePlan.data.plan.maxUsers === 2, "Master ajusta limite de usuários do plano");

    const secondUser = await api("/api/users", {
      method: "POST",
      cookie: activeCompanyCookie,
      body: {
        name: "Segundo Usuário B",
        username: `segundo_${suffix}`,
        email: `segundo_${suffix}@teste.local`,
        password: "segundo123",
        role: "ATTENDANT",
        active: true,
      },
    });
    assert(secondUser.status === 201, "Empresa B cria segundo usuário dentro do novo limite");
    const secondUserId = secondUser.data.user.id;

    const adminUsersB = await api(`/api/admin/users?companyId=${company.id}`, { cookie: adminCookie });
    assert(adminUsersB.status === 200 && adminUsersB.data.items.length === 2, "Painel lista usuários filtrando por empresa");
    const companyAdminUser = adminUsersB.data.items.find((user) => user.username === companyAdminUsername);
    assert(Boolean(companyAdminUser), "Painel identifica o administrador da empresa");

    const demoteLastAdmin = await api(`/api/admin/users/${companyAdminUser.id}`, {
      method: "PATCH",
      cookie: adminCookie,
      body: { role: "ATTENDANT" },
    });
    assert(demoteLastAdmin.status === 422 && demoteLastAdmin.data?.code === "LAST_ADMIN", "Último administrador ativo da empresa não pode ser rebaixado (422)");

    const updateSecondUser = await api(`/api/admin/users/${secondUserId}`, {
      method: "PATCH",
      cookie: adminCookie,
      body: { name: "Segundo Usuário Editado", role: "CASHIER" },
    });
    assert(updateSecondUser.status === 200 && updateSecondUser.data.user.role === "CASHIER" && updateSecondUser.data.user.name === "Segundo Usuário Editado", "Master edita cargo e dados de um usuário da empresa");

    const secondLogin = await loginTenant(`segundo_${suffix}`, "segundo123");
    assert(secondLogin.status === 200 && secondLogin.data.user.role === "CASHIER", "Alteração de permissão reflete no login do usuário");
    const secondCookie = secondLogin.cookie;

    const blockSecond = await api(`/api/admin/users/${secondUserId}`, {
      method: "PATCH",
      cookie: adminCookie,
      body: { active: false },
    });
    assert(blockSecond.status === 200 && blockSecond.data.user.active === false, "Master bloqueia usuário da empresa");
    const blockedUserSession = await api("/api/orders", { cookie: secondCookie });
    assert(blockedUserSession.status === 401, "Sessão do usuário bloqueado é rejeitada (401)");
    const blockedUserLogin = await loginTenant(`segundo_${suffix}`, "segundo123");
    assert(blockedUserLogin.status === 401, "Usuário bloqueado não consegue fazer login (401)");

    const unblockSecond = await api(`/api/admin/users/${secondUserId}`, {
      method: "PATCH",
      cookie: adminCookie,
      body: { active: true },
    });
    assert(unblockSecond.status === 200 && unblockSecond.data.user.active === true, "Master reativa usuário da empresa");

    const searchUser = await api(`/api/admin/users?search=${encodeURIComponent(`segundo_${suffix}`)}`, { cookie: adminCookie });
    assert(searchUser.status === 200 && searchUser.data.items.length === 1 && searchUser.data.items[0].company?.id === company.id, "Busca de usuários encontra o usuário e sua empresa");

    section("10. Configurações da plataforma e branding");
    const platformLogoPng = await sharp({
      create: { width: 400, height: 400, channels: 3, background: { r: 234, g: 88, b: 12 } },
    })
      .png()
      .toBuffer();
    const settingsForm = new FormData();
    settingsForm.append("platformName", "PedeJá Teste");
    settingsForm.append("primaryColor", "#2563eb");
    settingsForm.append("accentColor", "#0ea5e9");
    settingsForm.append("generalInfo", "Informações de teste da plataforma.");
    settingsForm.append("supportEmail", "suporte-teste@pedeja.local");
    settingsForm.append("supportPhone", "(11) 90000-0000");
    settingsForm.append("logo", new Blob([platformLogoPng], { type: "image/png" }), "logo-plataforma.png");

    const updatedSettings = await apiForm("/api/admin/settings", {
      method: "PATCH",
      cookie: adminCookie,
      formData: settingsForm,
    });
    assert(updatedSettings.status === 200 && updatedSettings.data.settings.platformName === "PedeJá Teste" && updatedSettings.data.settings.primaryColor === "#2563eb", "Master altera nome, cores e informações da plataforma");
    const platformLogoUrl = updatedSettings.data.settings.logoUrl;
    assert(/^\/uploads\/platform\/[a-f0-9-]+\.webp$/.test(platformLogoUrl ?? ""), "Logo da plataforma é salvo em /uploads/platform/*.webp");
    created.logoUrls.push(platformLogoUrl);
    assert((await fetch(`${BASE_URL}${platformLogoUrl}`)).status === 200, "Logo da plataforma é servido em WebP");

    const brandingUpdated = await api("/api/platform/branding");
    assert(brandingUpdated.data.branding.platformName === "PedeJá Teste" && brandingUpdated.data.branding.logoUrl === platformLogoUrl, "Branding público reflete alterações imediatamente");

    const restoreForm = new FormData();
    restoreForm.append("platformName", "PedeJá");
    restoreForm.append("primaryColor", "#f97316");
    restoreForm.append("accentColor", "#f59e0b");
    restoreForm.append("generalInfo", "Plataforma de comandas em tempo real para padarias, lanchonetes e restaurantes.");
    restoreForm.append("supportEmail", "suporte@pedeja.local");
    restoreForm.append("supportPhone", "");
    restoreForm.append("removeLogo", "true");
    const restoredSettings = await apiForm("/api/admin/settings", {
      method: "PATCH",
      cookie: adminCookie,
      formData: restoreForm,
    });
    assert(restoredSettings.status === 200 && restoredSettings.data.settings.platformName === "PedeJá" && restoredSettings.data.settings.logoUrl === null, "Configurações originais da plataforma são restauradas");
    assert((await fetch(`${BASE_URL}${platformLogoUrl}`)).status === 404, "Logo de teste da plataforma é removido");

    section("11. Dashboard consolidado e logs finais");
    const dashboardFinal = await api("/api/admin/dashboard", { cookie: adminCookie });
    const dashFinal = dashboardFinal.data.dashboard;
    assert(dashFinal.totals.companies >= dashInitial.totals.companies + 1, "Dashboard contabiliza a nova empresa");
    assert(dashFinal.totals.orders >= dashInitial.totals.orders + 1, "Dashboard contabiliza as comandas da nova empresa");
    assert(dashFinal.totals.users >= dashInitial.totals.users + 2, "Dashboard contabiliza os novos usuários");
    assert(dashFinal.charts.topCompanies.some((item) => item.companyId === company.id), "Empresa de teste aparece no ranking de empresas mais utilizadas");

    const finalLogs = await api("/api/admin/audit-logs?pageSize=50", { cookie: adminCookie });
    const finalActions = new Set(finalLogs.data.items.map((log) => log.action));
    for (const [action, label] of [
      ["company.created", "criação de empresa"],
      ["company.updated", "alteração de empresa"],
      ["company.status_changed", "bloqueio/reativação de empresa"],
      ["company.impersonated", "entrada como empresa"],
      ["company.impersonation_exited", "retorno ao painel"],
      ["user.updated", "alteração de usuário"],
      ["plan.created", "criação de plano"],
      ["plan.updated", "alteração de plano"],
      ["settings.updated", "alteração de configurações"],
    ]) {
      assert(finalActions.has(action), `Logs registram ${label}`);
    }
    assert(finalLogs.data.pagination.pageSize === 50 && typeof finalLogs.data.pagination.total === "number", "Logs retornam paginação");

    section("12. Dashboard da empresa B e listagens finais");
    const companyDashboard = await api("/api/dashboard", { cookie: activeCompanyCookie });
    assert(companyDashboard.status === 200 && companyDashboard.data.dashboard.openOrders === 1, "Dashboard da empresa B reflete apenas suas próprias comandas");
    const defaultDashboard = await api("/api/dashboard", { cookie: defaultCookie });
    assert(defaultDashboard.status === 200 && typeof defaultDashboard.data.dashboard.openOrders === "number", "Dashboard da empresa A continua respondendo com dados próprios");
    const companyDetail = await api(`/api/admin/companies/${company.id}`, { cookie: adminCookie });
    assert(companyDetail.status === 200 && companyDetail.data.company.users.length === 2 && companyDetail.data.company.recentOrders.some((item) => item.id === orderBId), "Detalhes da empresa exibem usuários e comandas relacionadas");

    console.log(`\nSmoke test do Painel Master concluído com sucesso: ${passed} verificações.`);
  } finally {
    for (const socket of sockets) {
      if (socket.connected) socket.close();
    }
    await cleanup();
  }
}

run().catch((error) => {
  console.error(`\nSmoke test do Painel Master falhou: ${error.message}`);
  if (error.stack) console.error(error.stack.split("\n").slice(1, 4).join("\n"));
  process.exitCode = 1;
});
