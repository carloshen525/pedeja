import { apiRequest } from "@/services/api-client";
import type {
  AddOrderItemInput,
  CreateOrderInput,
  OrderDTO,
  OrderScope,
  OrderStatus,
  PaymentMethod,
  UpdateOrderInput,
  UpdateOrderItemInput,
} from "@/types/order";

interface OrderResponse {
  order: OrderDTO;
}

interface OrderListResponse {
  orders: OrderDTO[];
}

export const ordersService = {
  async list(scope: OrderScope = "active"): Promise<OrderDTO[]> {
    const response = await apiRequest<OrderListResponse>(
      `/api/orders?scope=${encodeURIComponent(scope)}`,
    );
    return response.orders;
  },

  async get(orderId: string): Promise<OrderDTO> {
    const response = await apiRequest<OrderResponse>(`/api/orders/${orderId}`);
    return response.order;
  },

  async create(input: CreateOrderInput): Promise<OrderDTO> {
    const response = await apiRequest<OrderResponse>("/api/orders", {
      method: "POST",
      body: input,
    });
    return response.order;
  },

  async update(orderId: string, input: UpdateOrderInput): Promise<OrderDTO> {
    const response = await apiRequest<OrderResponse>(`/api/orders/${orderId}`, {
      method: "PATCH",
      body: input,
    });
    return response.order;
  },

  async addItem(orderId: string, input: AddOrderItemInput): Promise<OrderDTO> {
    const response = await apiRequest<OrderResponse>(
      `/api/orders/${orderId}/items`,
      {
        method: "POST",
        body: input,
      },
    );
    return response.order;
  },

  async updateItem(
    orderId: string,
    itemId: string,
    input: UpdateOrderItemInput,
  ): Promise<OrderDTO> {
    const response = await apiRequest<OrderResponse>(
      `/api/orders/${orderId}/items/${itemId}`,
      {
        method: "PATCH",
        body: input,
      },
    );
    return response.order;
  },

  async removeItem(orderId: string, itemId: string): Promise<OrderDTO> {
    const response = await apiRequest<OrderResponse>(
      `/api/orders/${orderId}/items/${itemId}`,
      { method: "DELETE" },
    );
    return response.order;
  },

  async updateStatus(orderId: string, status: OrderStatus): Promise<OrderDTO> {
    const response = await apiRequest<OrderResponse>(
      `/api/orders/${orderId}/status`,
      {
        method: "PATCH",
        body: { status },
      },
    );
    return response.order;
  },

  async close(orderId: string, paymentMethod: PaymentMethod): Promise<OrderDTO> {
    const response = await apiRequest<OrderResponse>(
      `/api/orders/${orderId}/close`,
      {
        method: "POST",
        body: { paymentMethod },
      },
    );
    return response.order;
  },
};
