import { z } from "zod";
import { TENANT_ROLES } from "@/lib/permissions";

function emptyStringToNull(value: unknown): unknown {
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed.length === 0 ? null : trimmed;
  }
  return value;
}

function emptyStringToUndefined(value: unknown): unknown {
  if (typeof value === "string" && value.trim().length === 0) return undefined;
  return value;
}

const optionalSearch = z.preprocess(
  emptyStringToUndefined,
  z.string().trim().max(120, "Busca muito longa.").optional(),
);

const optionalId = z.preprocess(emptyStringToUndefined, z.string().trim().optional());

const emailSchema = z
  .string({ required_error: "Informe o email.", invalid_type_error: "Email inválido." })
  .trim()
  .toLowerCase()
  .email("Email inválido.")
  .max(120, "O email deve ter no máximo 120 caracteres.");

const optionalEmail = z.preprocess(
  emptyStringToNull,
  emailSchema.nullable().optional(),
);

const passwordSchema = z
  .string({ required_error: "Informe a senha.", invalid_type_error: "Senha inválida." })
  .min(6, "A senha deve ter pelo menos 6 caracteres.")
  .max(100, "A senha deve ter no máximo 100 caracteres.");

const usernameSchema = z
  .string({ required_error: "Informe o usuário.", invalid_type_error: "Usuário inválido." })
  .trim()
  .min(3, "O usuário deve ter pelo menos 3 caracteres.")
  .max(30, "O usuário deve ter no máximo 30 caracteres.")
  .regex(
    /^[a-zA-Z0-9._-]+$/,
    "Use apenas letras, números, ponto, hífen ou sublinhado no usuário.",
  )
  .transform((value) => value.toLowerCase());

const optionalName = z
  .string()
  .trim()
  .min(2, "O nome deve ter pelo menos 2 caracteres.")
  .max(80, "O nome deve ter no máximo 80 caracteres.");

const optionalDateInput = z.preprocess(
  emptyStringToNull,
  z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida. Use o formato AAAA-MM-DD.")
    .nullable()
    .optional(),
);

const phoneSchema = z.preprocess(
  emptyStringToNull,
  z
    .string()
    .trim()
    .max(30, "O telefone deve ter no máximo 30 caracteres.")
    .nullable()
    .optional(),
);

const companyStatusSchema = z.enum(["ACTIVE", "BLOCKED"], {
  errorMap: () => ({ message: "Status da empresa inválido." }),
});

const subscriptionStatusSchema = z.enum(
  ["ACTIVE", "TRIAL", "SUSPENDED", "EXPIRED", "CANCELED"],
  { errorMap: () => ({ message: "Status da assinatura inválido." }) },
);

const tenantRoleSchema = z.enum(TENANT_ROLES, {
  errorMap: () => ({ message: "Perfil inválido." }),
});

export const adminLoginSchema = z.object({
  email: z
    .string({ required_error: "Informe o email.", invalid_type_error: "Email inválido." })
    .trim()
    .toLowerCase()
    .min(1, "Informe o email.")
    .email("Email inválido."),
  password: z
    .string({ required_error: "Informe a senha.", invalid_type_error: "Senha inválida." })
    .min(1, "Informe a senha.")
    .max(200, "Senha muito longa."),
});

const pageSchema = z.coerce
  .number({ invalid_type_error: "Página inválida." })
  .int("Página inválida.")
  .min(1, "Página inválida.")
  .default(1);

const pageSizeSchema = z.coerce
  .number({ invalid_type_error: "Tamanho de página inválido." })
  .int("Tamanho de página inválido.")
  .min(1, "Tamanho de página inválido.")
  .max(50, "Tamanho de página inválido.")
  .default(10);

export const companyListQuerySchema = z.object({
  page: pageSchema,
  pageSize: pageSizeSchema,
  search: optionalSearch,
  status: z
    .enum(["ALL", "ACTIVE", "BLOCKED"], {
      errorMap: () => ({ message: "Status inválido." }),
    })
    .optional()
    .default("ALL"),
  planId: optionalId,
});

export const createCompanySchema = z.object({
  name: z
    .string({ required_error: "Informe o nome da empresa." })
    .trim()
    .min(2, "O nome da empresa deve ter pelo menos 2 caracteres.")
    .max(100, "O nome da empresa deve ter no máximo 100 caracteres."),
  responsibleName: optionalName,
  email: emailSchema,
  phone: phoneSchema,
  planId: z.string({ required_error: "Selecione um plano." }).trim().min(1, "Selecione um plano."),
  status: companyStatusSchema.optional().default("ACTIVE"),
  subscriptionStatus: subscriptionStatusSchema.optional().default("TRIAL"),
  subscriptionStartDate: optionalDateInput,
  subscriptionEndDate: optionalDateInput,
  adminUsername: usernameSchema,
  adminEmail: emailSchema,
  adminPassword: passwordSchema,
});

export const updateCompanySchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "O nome da empresa deve ter pelo menos 2 caracteres.")
      .max(100, "O nome da empresa deve ter no máximo 100 caracteres.")
      .optional(),
    responsibleName: optionalName.optional(),
    email: emailSchema.optional(),
    phone: phoneSchema,
    planId: z.string().trim().min(1, "Selecione um plano.").optional(),
    status: companyStatusSchema.optional(),
    subscriptionStatus: subscriptionStatusSchema.optional(),
    subscriptionStartDate: optionalDateInput,
    subscriptionEndDate: optionalDateInput,
    removeLogo: z.boolean().optional(),
  })
  .refine(
    (data) =>
      Object.keys(data).some(
        (key) => key !== "removeLogo" && data[key as keyof typeof data] !== undefined,
      ) || data.removeLogo === true,
    { message: "Informe ao menos um campo para atualizar." },
  );

const optionalLimit = z.preprocess(
  (value) => (value === "" || value === null ? null : value),
  z.coerce
    .number({ invalid_type_error: "Limite inválido." })
    .int("O limite deve ser um número inteiro.")
    .min(1, "O limite deve ser pelo menos 1.")
    .nullable()
    .optional(),
);

const featuresSchema = z
  .array(z.string().trim().min(1, "Recurso inválido.").max(80, "Recurso muito longo."))
  .max(20, "Informe no máximo 20 recursos.")
  .optional()
  .default([]);

const planFields = {
  name: z
    .string({ required_error: "Informe o nome do plano." })
    .trim()
    .min(2, "O nome do plano deve ter pelo menos 2 caracteres.")
    .max(60, "O nome do plano deve ter no máximo 60 caracteres."),
  description: z.preprocess(
    emptyStringToNull,
    z.string().trim().max(240, "A descrição deve ter no máximo 240 caracteres.").nullable().optional(),
  ),
  monthlyPrice: z.coerce
    .number({ invalid_type_error: "Valor mensal inválido." })
    .min(0, "O valor mensal não pode ser negativo.")
    .max(99999.99, "Valor mensal muito alto."),
  maxUsers: optionalLimit,
  maxProducts: optionalLimit,
  features: featuresSchema,
  active: z.boolean().optional().default(true),
};

export const createPlanSchema = z.object(planFields);

export const updatePlanSchema = z
  .object({
    name: planFields.name.optional(),
    description: planFields.description,
    monthlyPrice: planFields.monthlyPrice.optional(),
    maxUsers: optionalLimit,
    maxProducts: optionalLimit,
    features: z
      .array(z.string().trim().min(1).max(80))
      .max(20, "Informe no máximo 20 recursos.")
      .optional(),
    active: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Informe ao menos um campo para atualizar.",
  });

export const adminUserListQuerySchema = z.object({
  page: pageSchema,
  pageSize: pageSizeSchema,
  search: optionalSearch,
  companyId: optionalId,
  role: z
    .enum(["ALL", ...TENANT_ROLES], {
      errorMap: () => ({ message: "Perfil inválido." }),
    })
    .optional()
    .default("ALL"),
  status: z
    .enum(["ALL", "ACTIVE", "INACTIVE"], {
      errorMap: () => ({ message: "Status inválido." }),
    })
    .optional()
    .default("ALL"),
});

export const updateAdminUserSchema = z
  .object({
    name: optionalName.optional(),
    email: optionalEmail,
    role: tenantRoleSchema.optional(),
    active: z.boolean().optional(),
    password: z.preprocess(emptyStringToUndefined, passwordSchema.optional()),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Informe ao menos um campo para atualizar.",
  });

export const auditLogQuerySchema = z.object({
  page: pageSchema,
  pageSize: pageSizeSchema,
  search: optionalSearch,
  action: optionalId,
  companyId: optionalId,
});

export const updateSettingsSchema = z.object({
  platformName: z
    .string({ required_error: "Informe o nome da plataforma." })
    .trim()
    .min(2, "O nome da plataforma deve ter pelo menos 2 caracteres.")
    .max(60, "O nome da plataforma deve ter no máximo 60 caracteres."),
  primaryColor: z
    .string()
    .trim()
    .regex(/^#[0-9a-fA-F]{6}$/, "Cor primária inválida. Use o formato #RRGGBB."),
  accentColor: z
    .string()
    .trim()
    .regex(/^#[0-9a-fA-F]{6}$/, "Cor de destaque inválida. Use o formato #RRGGBB."),
  generalInfo: z.preprocess(
    emptyStringToNull,
    z.string().trim().max(600, "As informações gerais devem ter no máximo 600 caracteres.").nullable().optional(),
  ),
  supportEmail: optionalEmail,
  supportPhone: phoneSchema,
  removeLogo: z.boolean().optional(),
});
