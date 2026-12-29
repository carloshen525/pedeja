import { Prisma } from "@prisma/client";
import { NextResponse, type NextRequest } from "next/server";
import { ZodError, type ZodTypeAny, type z } from "zod";

export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;

  constructor(status: number, message: string, code?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

export function jsonError(
  status: number,
  message: string,
  code?: string,
): NextResponse {
  return NextResponse.json(
    { error: message, ...(code ? { code } : {}) },
    { status },
  );
}

export function handleApiError(error: unknown): NextResponse {
  if (error instanceof ApiError) {
    return jsonError(error.status, error.message, error.code);
  }

  if (error instanceof ZodError) {
    return jsonError(
      422,
      error.issues[0]?.message ?? "Dados inválidos.",
      "VALIDATION_ERROR",
    );
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      return jsonError(
        409,
        "Já existe um registro com este valor. Verifique os campos únicos.",
        "CONFLICT",
      );
    }
    if (error.code === "P2025") {
      return jsonError(404, "Registro não encontrado.", "NOT_FOUND");
    }
    if (error.code === "P2003") {
      return jsonError(
        409,
        "Este registro está vinculado a outros dados e não pode ser alterado.",
        "CONFLICT",
      );
    }
  }

  console.error("[api] Erro inesperado:", error);
  return jsonError(500, "Erro interno do servidor. Tente novamente.", "INTERNAL_ERROR");
}

export function parseData<T extends ZodTypeAny>(
  schema: T,
  raw: unknown,
): z.infer<T> {
  const result = schema.safeParse(raw);
  if (!result.success) {
    throw new ApiError(
      422,
      result.error.issues[0]?.message ?? "Dados inválidos.",
      "VALIDATION_ERROR",
    );
  }

  return result.data;
}

export async function parseJson<T extends ZodTypeAny>(
  request: Request,
  schema: T,
): Promise<z.infer<T>> {
  let raw: unknown;

  try {
    raw = await request.json();
  } catch {
    throw new ApiError(400, "Corpo da requisição inválido.", "INVALID_BODY");
  }

  return parseData(schema, raw);
}

export function parseSearchParams<T extends ZodTypeAny>(
  request: NextRequest,
  schema: T,
): z.infer<T> {
  const raw = Object.fromEntries(request.nextUrl.searchParams.entries());
  const result = schema.safeParse(raw);
  if (!result.success) {
    throw new ApiError(
      400,
      result.error.issues[0]?.message ?? "Parâmetros inválidos.",
      "INVALID_QUERY",
    );
  }
  return result.data;
}

type RouteHandler<Context> = (
  request: NextRequest,
  context: Context,
) => Promise<NextResponse> | NextResponse;

export function withRoute<Context = unknown>(
  handler: RouteHandler<Context>,
): RouteHandler<Context> {
  return async (request, context) => {
    try {
      return await handler(request, context);
    } catch (error) {
      return handleApiError(error);
    }
  };
}

export function isSecureRequest(request: NextRequest): boolean {
  const forwardedProto = request.headers
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim();
  if (forwardedProto) return forwardedProto === "https";
  return request.nextUrl.protocol === "https:";
}
