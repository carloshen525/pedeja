import { z } from "zod";
import { TENANT_ROLES } from "@/lib/permissions";
import { ORDER_SCOPES, ORDER_STATUSES, PAYMENT_METHODS } from "@/types/order";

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

const optionalCustomerName = z.preprocess(
  emptyStringToNull,
  z
    .string({ invalid_type_error: "Nome do cliente inválido." })
    .max(80, "O nome do cliente deve ter no máximo 80 caracteres.")
    .nullable()
    .optional(),
);

const optionalTableNumber = z.preprocess(
  emptyStringToNull,
  z
    .string({ invalid_type_error: "Mesa inválida." })
    .max(20, "A mesa deve ter no máximo 20 caracteres.")
    .nullable()
    .optional(),
);

const optionalNotes = z.preprocess(
  emptyStringToNull,
  z
    .string({ invalid_type_error: "Observação inválida." })
    .max(200, "A observação deve ter no máximo 200 caracteres.")
    .nullable()
    .optional(),
);

const quantitySchema = z.coerce
  .number({ invalid_type_error: "Quantidade inválida." })
  .int("A quantidade deve ser um número inteiro.")
  .min(1, "A quantidade mínima é 1.")
  .max(999, "A quantidade máxima é 999.");

export const loginSchema = z.object({
  username: z
    .string({
      required_error: "Informe o usuário.",
      invalid_type_error: "Usuário inválido.",
    })
    .trim()
    .min(1, "Informe o usuário.")
    .max(60, "Usuário muito longo.")
    .transform((value) => value.toLowerCase()),
  password: z
    .string({
      required_error: "Informe a senha.",
      invalid_type_error: "Senha inválida.",
    })
    .min(1, "Informe a senha.")
    .max(200, "Senha muito longa."),
});

export const orderScopeSchema = z.object({
  scope: z
    .enum(ORDER_SCOPES, {
      errorMap: () => ({ message: "Escopo de consulta inválido." }),
    })
    .optional()
    .default("active"),
});

export const createOrderSchema = z.object({
  customerName: optionalCustomerName,
  tableNumber: optionalTableNumber,
});

export const updateOrderSchema = z
  .object({
    customerName: optionalCustomerName,
    tableNumber: optionalTableNumber,
  })
  .refine(
    (data) => data.customerName !== undefined || data.tableNumber !== undefined,
    {
      message: "Informe ao menos um campo para atualizar.",
      path: ["customerName"],
    },
  );

export const addOrderItemSchema = z.object({
  productId: z.string().trim().min(1, "Produto inválido."),
  quantity: quantitySchema.default(1),
  notes: optionalNotes,
});

export const updateOrderItemSchema = z
  .object({
    quantity: quantitySchema.optional(),
    notes: optionalNotes,
  })
  .refine((data) => data.quantity !== undefined || data.notes !== undefined, {
    message: "Informe a quantidade ou a observação.",
    path: ["quantity"],
  });

export const updateOrderStatusSchema = z.object({
  status: z.enum(ORDER_STATUSES, {
    errorMap: () => ({ message: "Status inválido." }),
  }),
});

export const closeOrderSchema = z.object({
  paymentMethod: z.enum(PAYMENT_METHODS, {
    errorMap: () => ({ message: "Selecione uma forma de pagamento válida." }),
  }),
});

const productNameSchema = z
  .string({
    required_error: "Informe o nome do produto.",
    invalid_type_error: "Nome inválido.",
  })
  .trim()
  .min(2, "O nome do produto deve ter pelo menos 2 caracteres.")
  .max(80, "O nome do produto deve ter no máximo 80 caracteres.");

const productCodeSchema = z
  .string({
    required_error: "Informe o código do produto.",
    invalid_type_error: "Código inválido.",
  })
  .trim()
  .min(1, "Informe o código do produto.")
  .max(30, "O código deve ter no máximo 30 caracteres.")
  .transform((value) => value.toUpperCase());

const productPriceSchema = z.coerce
  .number({ invalid_type_error: "Preço inválido." })
  .finite("Preço inválido.")
  .min(0.01, "O preço deve ser maior que zero.")
  .max(999999.99, "O preço informado é muito alto.");

const productCategorySchema = z
  .string({
    required_error: "Selecione uma categoria.",
    invalid_type_error: "Categoria inválida.",
  })
  .trim()
  .min(1, "Selecione uma categoria.");

const productDescriptionSchema = z.preprocess(
  emptyStringToNull,
  z
    .string({ invalid_type_error: "Descrição inválida." })
    .trim()
    .max(300, "A descrição deve ter no máximo 300 caracteres.")
    .nullable()
    .optional(),
);

export const createProductSchema = z.object({
  name: productNameSchema,
  code: productCodeSchema,
  description: productDescriptionSchema,
  price: productPriceSchema,
  categoryId: productCategorySchema,
  active: z.boolean().optional().default(true),
  isFeatured: z.boolean().optional().default(false),
  isPromo: z.boolean().optional().default(false),
  isBestSeller: z.boolean().optional().default(false),
  isNew: z.boolean().optional().default(false),
});

export const updateProductSchema = z
  .object({
    name: productNameSchema.optional(),
    code: productCodeSchema.optional(),
    description: productDescriptionSchema,
    price: productPriceSchema.optional(),
    categoryId: productCategorySchema.optional(),
    active: z.boolean().optional(),
    isFeatured: z.boolean().optional(),
    isPromo: z.boolean().optional(),
    isBestSeller: z.boolean().optional(),
    isNew: z.boolean().optional(),
    removeImage: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Informe ao menos um campo para atualizar.",
  });

export const categoryNameSchema = z
  .string({
    required_error: "Informe o nome da categoria.",
    invalid_type_error: "Nome inválido.",
  })
  .trim()
  .min(2, "O nome da categoria deve ter pelo menos 2 caracteres.")
  .max(40, "O nome da categoria deve ter no máximo 40 caracteres.");

export const createCategorySchema = z.object({
  name: categoryNameSchema,
});

const userNameSchema = z
  .string({
    required_error: "Informe o nome.",
    invalid_type_error: "Nome inválido.",
  })
  .trim()
  .min(2, "O nome deve ter pelo menos 2 caracteres.")
  .max(80, "O nome deve ter no máximo 80 caracteres.");

const usernameSchema = z
  .string({
    required_error: "Informe o usuário.",
    invalid_type_error: "Usuário inválido.",
  })
  .trim()
  .min(3, "O usuário deve ter pelo menos 3 caracteres.")
  .max(30, "O usuário deve ter no máximo 30 caracteres.")
  .regex(
    /^[a-zA-Z0-9._-]+$/,
    "Use apenas letras, números, ponto, hífen ou sublinhado no usuário.",
  )
  .transform((value) => value.toLowerCase());

const passwordSchema = z
  .string({
    required_error: "Informe a senha.",
    invalid_type_error: "Senha inválida.",
  })
  .min(6, "A senha deve ter pelo menos 6 caracteres.")
  .max(100, "A senha deve ter no máximo 100 caracteres.");

const roleSchema = z.enum(TENANT_ROLES, {
  errorMap: () => ({ message: "Perfil inválido." }),
});

const optionalUserEmail = z.preprocess(
  emptyStringToNull,
  z
    .string({ invalid_type_error: "Email inválido." })
    .trim()
    .toLowerCase()
    .email("Email inválido.")
    .max(120, "O email deve ter no máximo 120 caracteres.")
    .nullable()
    .optional(),
);

export const createUserSchema = z.object({
  name: userNameSchema,
  username: usernameSchema,
  email: optionalUserEmail,
  password: passwordSchema,
  role: roleSchema,
  active: z.boolean().optional().default(true),
});

export const updateUserSchema = z
  .object({
    name: userNameSchema.optional(),
    username: usernameSchema.optional(),
    email: optionalUserEmail,
    password: z.preprocess(
      emptyStringToUndefined,
      passwordSchema.optional(),
    ),
    role: roleSchema.optional(),
    active: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Informe ao menos um campo para atualizar.",
  });

const dateOnlySchema = z.preprocess(
  emptyStringToUndefined,
  z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida. Use o formato AAAA-MM-DD.")
    .optional(),
);

export const reportQuerySchema = z.object({
  from: dateOnlySchema,
  to: dateOnlySchema,
});
