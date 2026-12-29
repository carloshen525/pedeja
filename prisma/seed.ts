import { Prisma, PrismaClient, Role, SubscriptionStatus } from "@prisma/client";
import { loadEnvConfig } from "@next/env";
import { hashPassword } from "../lib/password";

loadEnvConfig(process.cwd());

const prisma = new PrismaClient();

const DEFAULT_COMPANY_ID = "company_default";
const IS_PRODUCTION = process.env.NODE_ENV === "production";
const ALLOW_INSECURE_SEED_DEFAULTS =
  process.env.ALLOW_INSECURE_SEED_DEFAULTS === "true";

function assertSecureSeedPassword(
  envName: string,
  configured: string | undefined,
  defaultPassword: string,
): void {
  if (!IS_PRODUCTION || ALLOW_INSECURE_SEED_DEFAULTS) return;
  if (!configured || configured === defaultPassword || configured.length < 8) {
    throw new Error(
      `[seed] ${envName} precisa ser definido com uma senha forte (mínimo 8 caracteres, diferente do valor padrão) antes do primeiro deploy em produção.`,
    );
  }
}

const DEFAULT_PLANS = [
  {
    id: "plan_basico",
    name: "Básico",
    description: "Para negócios que estão começando.",
    monthlyPrice: "99.90",
    maxUsers: 5,
    maxProducts: 50,
    features: [
      "Comandas em tempo real",
      "Cozinha e caixa",
      "Relatórios essenciais",
    ],
  },
  {
    id: "plan_premium",
    name: "Premium",
    description: "Para estabelecimentos em crescimento.",
    monthlyPrice: "199.90",
    maxUsers: 15,
    maxProducts: 300,
    features: [
      "Tudo do Básico",
      "Catálogo com imagens",
      "Relatórios completos",
      "Suporte prioritário",
    ],
  },
  {
    id: "plan_enterprise",
    name: "Enterprise",
    description: "Operação avançada, sem limites de cadastro.",
    monthlyPrice: "399.90",
    maxUsers: null,
    maxProducts: null,
    features: [
      "Tudo do Premium",
      "Usuários e produtos ilimitados",
      "Atendimento dedicado",
    ],
  },
];

const DEFAULT_USERS: Array<{
  name: string;
  username: string;
  email: string;
  role: Role;
  passwordEnv: string;
  defaultPassword: string;
}> = [
  {
    name: "Administrador",
    username: "admin",
    email: "admin@pedeja.local",
    role: "ADMIN",
    passwordEnv: "SEED_ADMIN_PASSWORD",
    defaultPassword: "admin123",
  },
  {
    name: "Atendente",
    username: "atendente",
    email: "atendente@pedeja.local",
    role: "ATTENDANT",
    passwordEnv: "SEED_ATTENDANT_PASSWORD",
    defaultPassword: "atendente123",
  },
  {
    name: "Caixa",
    username: "caixa",
    email: "caixa@pedeja.local",
    role: "CASHIER",
    passwordEnv: "SEED_CASHIER_PASSWORD",
    defaultPassword: "caixa123",
  },
  {
    name: "Cozinha",
    username: "cozinha",
    email: "cozinha@pedeja.local",
    role: "KITCHEN",
    passwordEnv: "SEED_KITCHEN_PASSWORD",
    defaultPassword: "cozinha123",
  },
];

const DEFAULT_CATEGORIES = [
  "Lanches",
  "Salgados",
  "Bebidas",
  "Doces",
  "Padaria",
  "Outros",
];

const DEFAULT_PRODUCTS: Array<{
  name: string;
  code: string;
  price: number;
  category: string;
}> = [
  { name: "X-Burger", code: "L001", price: 24.9, category: "Lanches" },
  { name: "X-Salada", code: "L002", price: 27.9, category: "Lanches" },
  { name: "X-Bacon", code: "L003", price: 31.9, category: "Lanches" },
  { name: "Misto Quente", code: "L004", price: 14.9, category: "Lanches" },
  { name: "Coxinha de Frango", code: "S001", price: 9.5, category: "Salgados" },
  { name: "Pastel de Carne", code: "S002", price: 12.0, category: "Salgados" },
  { name: "Empada de Palmito", code: "S003", price: 9.0, category: "Salgados" },
  { name: "Kibe Assado", code: "S004", price: 8.5, category: "Salgados" },
  { name: "Café Expresso", code: "B001", price: 6.0, category: "Bebidas" },
  { name: "Café com Leite", code: "B002", price: 8.5, category: "Bebidas" },
  { name: "Refrigerante Lata", code: "B003", price: 7.0, category: "Bebidas" },
  { name: "Suco de Laranja", code: "B004", price: 11.9, category: "Bebidas" },
  { name: "Água Mineral", code: "B005", price: 4.0, category: "Bebidas" },
  { name: "Bolo de Pote", code: "D001", price: 12.9, category: "Doces" },
  { name: "Brigadeiro Gourmet", code: "D002", price: 5.5, category: "Doces" },
  { name: "Pudim em Fatia", code: "D003", price: 10.9, category: "Doces" },
  { name: "Pão Francês", code: "P001", price: 1.2, category: "Padaria" },
  { name: "Pão de Queijo", code: "P002", price: 6.5, category: "Padaria" },
  { name: "Croissant de Presunto e Queijo", code: "P003", price: 13.9, category: "Padaria" },
  { name: "Combo Café da Manhã", code: "O001", price: 22.9, category: "Outros" },
];

async function seedPlans() {
  let created = 0;

  for (const plan of DEFAULT_PLANS) {
    const existing = await prisma.plan.findUnique({
      where: { id: plan.id },
      select: { id: true },
    });
    if (existing) continue;

    const sameName = await prisma.plan.findUnique({
      where: { name: plan.name },
      select: { id: true },
    });
    if (sameName) continue;

    await prisma.plan.create({
      data: {
        id: plan.id,
        name: plan.name,
        description: plan.description,
        monthlyPrice: new Prisma.Decimal(plan.monthlyPrice),
        maxUsers: plan.maxUsers,
        maxProducts: plan.maxProducts,
        features: plan.features,
        active: true,
      },
    });
    created += 1;
  }

  return created;
}

async function seedDefaultCompany() {
  const existing = await prisma.company.findUnique({
    where: { id: DEFAULT_COMPANY_ID },
  });

  if (!existing) {
    const premium = await prisma.plan.findUnique({
      where: { id: "plan_premium" },
      select: { id: true },
    });

    await prisma.company.create({
      data: {
        id: DEFAULT_COMPANY_ID,
        name: "Meu Estabelecimento",
        responsibleName: "Administrador",
        email: "contato@pedeja.local",
        planId: premium?.id ?? null,
        status: "ACTIVE",
        subscriptionStatus: SubscriptionStatus.ACTIVE,
        subscriptionStartDate: new Date(),
        subscriptionEndDate: new Date("2099-12-31T23:59:59.000Z"),
      },
    });
    return true;
  }

  if (!existing.planId) {
    const premium = await prisma.plan.findUnique({
      where: { id: "plan_premium" },
      select: { id: true },
    });
    if (premium) {
      await prisma.company.update({
        where: { id: DEFAULT_COMPANY_ID },
        data: { planId: premium.id },
      });
    }
  }

  return false;
}

async function seedPlatformSettings() {
  const existing = await prisma.platformSetting.findUnique({
    where: { id: "platform" },
    select: { id: true },
  });
  if (existing) return false;

  await prisma.platformSetting.create({
    data: {
      id: "platform",
      platformName: "PedeJá",
      primaryColor: "#f97316",
      accentColor: "#f59e0b",
      generalInfo:
        "Plataforma de comandas em tempo real para padarias, lanchonetes e restaurantes.",
      supportEmail: "suporte@pedeja.local",
    },
  });
  return true;
}

async function seedMasterUser() {
  const email = (process.env.SEED_MASTER_EMAIL || "master@pedeja.com")
    .trim()
    .toLowerCase();
  const username = (process.env.SEED_MASTER_USERNAME || "master")
    .trim()
    .toLowerCase();
  const existing = await prisma.user.findFirst({
    where: { OR: [{ email }, { username }, { role: "SUPER_ADMIN" }] },
    select: { id: true },
  });
  if (existing) return false;

  const configuredPassword = process.env.SEED_MASTER_PASSWORD;
  assertSecureSeedPassword(
    "SEED_MASTER_PASSWORD",
    configuredPassword,
    "master123",
  );
  const password = configuredPassword || "master123";

  await prisma.user.create({
    data: {
      name: "Master",
      username,
      email,
      role: "SUPER_ADMIN",
      passwordHash: await hashPassword(password),
      active: true,
      companyId: null,
    },
  });
  return true;
}

async function seedUsers() {
  let created = 0;

  for (const user of DEFAULT_USERS) {
    const existing = await prisma.user.findUnique({
      where: { username: user.username },
      select: { id: true },
    });

    if (existing) continue;

    const configuredPassword = process.env[user.passwordEnv];
    assertSecureSeedPassword(
      user.passwordEnv,
      configuredPassword,
      user.defaultPassword,
    );
    const password = configuredPassword || user.defaultPassword;
    await prisma.user.create({
      data: {
        name: user.name,
        username: user.username,
        email: user.email,
        role: user.role,
        passwordHash: await hashPassword(password),
        active: true,
        companyId: DEFAULT_COMPANY_ID,
      },
    });
    created += 1;
  }

  return created;
}

async function seedCatalog() {
  const categories = new Map<string, string>();

  for (const name of DEFAULT_CATEGORIES) {
    const existing = await prisma.category.findFirst({
      where: { companyId: DEFAULT_COMPANY_ID, name },
      select: { id: true },
    });

    const category =
      existing ??
      (await prisma.category.create({
        data: { name, companyId: DEFAULT_COMPANY_ID },
        select: { id: true },
      }));

    categories.set(name, category.id);
  }

  let productsCreated = 0;

  for (const product of DEFAULT_PRODUCTS) {
    const existing = await prisma.product.findUnique({
      where: {
        companyId_code: {
          companyId: DEFAULT_COMPANY_ID,
          code: product.code,
        },
      },
      select: { id: true },
    });

    if (existing) continue;

    const categoryId = categories.get(product.category);
    if (!categoryId) continue;

    await prisma.product.create({
      data: {
        name: product.name,
        code: product.code,
        price: new Prisma.Decimal(product.price.toFixed(2)),
        categoryId,
        companyId: DEFAULT_COMPANY_ID,
        active: true,
      },
    });
    productsCreated += 1;
  }

  return { categories: categories.size, products: productsCreated };
}

async function main() {
  const plansCreated = await seedPlans();
  const companyCreated = await seedDefaultCompany();
  const platformSettingsCreated = await seedPlatformSettings();
  const masterCreated = await seedMasterUser();
  const usersCreated = await seedUsers();
  const catalog = await seedCatalog();

  console.log(
    `[seed] Planos criados: ${plansCreated} | Empresa padrão criada: ${companyCreated ? "sim" : "não"} | Master criado: ${masterCreated ? "sim" : "não"} | Configurações criadas: ${platformSettingsCreated ? "sim" : "não"} | Usuários criados: ${usersCreated} | Categorias garantidas: ${catalog.categories} | Produtos criados: ${catalog.products}`,
  );
}

main()
  .catch((error) => {
    console.error("[seed] Falha ao popular o banco:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
