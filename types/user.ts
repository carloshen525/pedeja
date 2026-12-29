import type { Role } from "@/lib/permissions";

export interface SessionUser {
  id: string;
  name: string;
  username: string;
  email: string | null;
  role: Role;
  active: boolean;
  companyId: string | null;
  companyName: string | null;
  impersonating: boolean;
  actorName: string | null;
}

export interface UserDTO {
  id: string;
  name: string;
  username: string;
  email: string | null;
  role: Role;
  active: boolean;
  lastAccessAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateUserInput {
  name: string;
  username: string;
  email?: string | null;
  password: string;
  role: Role;
  active: boolean;
}

export interface UpdateUserInput {
  name?: string;
  username?: string;
  email?: string | null;
  password?: string;
  role?: Role;
  active?: boolean;
}
