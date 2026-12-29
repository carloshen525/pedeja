import { SignJWT } from "jose/jwt/sign";
import { jwtVerify } from "jose/jwt/verify";
import { ROLES, type Role } from "@/lib/permissions";

export const SESSION_COOKIE = "comanda_session";
export const ADMIN_SESSION_COOKIE = "pedeja_admin_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 12;
export const IMPERSONATION_MAX_AGE_SECONDS = 60 * 60 * 2;

export type SessionSurface = "tenant" | "admin" | "impersonation";

export interface SessionPayload {
  userId: string;
  username: string;
  name: string;
  role: Role;
  surface: SessionSurface;
  companyId: string | null;
  companyName: string | null;
  actorName: string | null;
}

export interface CreateSessionInput {
  userId: string;
  username: string;
  name: string;
  role: Role;
  surface?: SessionSurface;
  companyId?: string | null;
  companyName?: string | null;
  actorName?: string | null;
  expiresInSeconds?: number;
}

const VALID_SURFACES: SessionSurface[] = ["tenant", "admin", "impersonation"];

function getSecretKey(): Uint8Array {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error(
      "SESSION_SECRET precisa estar definido com pelo menos 32 caracteres.",
    );
  }
  return new TextEncoder().encode(secret);
}

export async function createSessionToken(
  input: CreateSessionInput,
): Promise<string> {
  return new SignJWT({
    username: input.username,
    name: input.name,
    role: input.role,
    surface: input.surface ?? "tenant",
    companyId: input.companyId ?? null,
    companyName: input.companyName ?? null,
    actorName: input.actorName ?? null,
  })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setSubject(input.userId)
    .setIssuedAt()
    .setExpirationTime(`${input.expiresInSeconds ?? SESSION_MAX_AGE_SECONDS}s`)
    .sign(getSecretKey());
}

export async function verifySessionToken(
  token: string | null | undefined,
): Promise<SessionPayload | null> {
  if (!token) return null;

  try {
    const { payload } = await jwtVerify(token, getSecretKey(), {
      algorithms: ["HS256"],
    });

    const userId = payload.sub;
    const username = payload.username;
    const name = payload.name;
    const role = payload.role;
    const rawSurface = payload.surface;
    const surface =
      typeof rawSurface === "string" &&
      VALID_SURFACES.includes(rawSurface as SessionSurface)
        ? (rawSurface as SessionSurface)
        : "tenant";

    if (
      typeof userId !== "string" ||
      typeof username !== "string" ||
      typeof name !== "string" ||
      typeof role !== "string" ||
      !ROLES.includes(role as Role)
    ) {
      return null;
    }

    return {
      userId,
      username,
      name,
      role: role as Role,
      surface,
      companyId: typeof payload.companyId === "string" ? payload.companyId : null,
      companyName:
        typeof payload.companyName === "string" ? payload.companyName : null,
      actorName: typeof payload.actorName === "string" ? payload.actorName : null,
    };
  } catch {
    return null;
  }
}
