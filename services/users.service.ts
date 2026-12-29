import { apiRequest } from "@/services/api-client";
import type {
  CreateUserInput,
  UpdateUserInput,
  UserDTO,
} from "@/types/user";

export const usersService = {
  async list(): Promise<UserDTO[]> {
    const response = await apiRequest<{ users: UserDTO[] }>("/api/users");
    return response.users;
  },

  async create(input: CreateUserInput): Promise<UserDTO> {
    const response = await apiRequest<{ user: UserDTO }>("/api/users", {
      method: "POST",
      body: input,
    });
    return response.user;
  },

  async update(userId: string, input: UpdateUserInput): Promise<UserDTO> {
    const response = await apiRequest<{ user: UserDTO }>(`/api/users/${userId}`, {
      method: "PATCH",
      body: input,
    });
    return response.user;
  },
};
