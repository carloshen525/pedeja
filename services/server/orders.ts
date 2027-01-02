import { Prisma } from "@prisma/client";
import { endOfDay, startOfDay } from "@/lib/dates";
import { ApiError } from "@/lib/http";
import {
  orderInclude,
  toOrderDTO,
  type OrderWithRelations,
} from "@/lib/mappers";
import { NEXT_ORDER_STATUS, ORDER_STATUS_LABELS } from "@/lib/order-status";
import type { Role } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { REALTIME_EVENTS } from "@/lib/realtime";
import { emitRealtime } from "@/lib/socket-server";
import { attributeOrderToCampaign } from "@/services/server/campaign-tracking";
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

interface OrderActor {
  id: string;
  role: Role;
  companyId: string;
}

type TransactionClient = Prisma.TransactionClient;

function normalizeOptionalText(value: string | null | undefined): string | null {
  if (value === undefined || value === null) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

async function lockOrder(
  tx: TransactionClient,
  orderId: string,
  companyId: string,
): Promise<void> {
  const rows = await tx.$queryRaw<Array<{ id: string }>>`
    SELECT id FROM "orders"
    WHERE id = ${orderId} AND "empresa_id" = ${companyId}
    FOR UPDATE
  `;
  if (rows.length === 0) {
    throw new ApiError(404, "Comanda não encontrada.", "ORDER_NOT_FOUND");
  }
}

async function getOrderOrThrow(
  tx: TransactionClient,
  orderId: string,
  companyId: string,
): Promise<OrderWithRelations> {
  const order = await tx.order.findFirst({
    where: { id: orderId, companyId },
    include: orderInclude,
  });
  if (!order) {
    throw new ApiError(404, "Comanda não encontrada.", "ORDER_NOT_FOUND");
  }
  return order;
}

async function recalcOrderTotal(
  tx: TransactionClient,
  orderId: string,
  companyId: string,
): Promise<OrderWithRelations> {
  const items = await tx.orderItem.findMany({
    where: { orderId, companyId },
    select: { unitPrice: true, quantity: true },
  });

  const total = items.reduce(
    (sum, item) => sum.add(item.unitPrice.mul(item.quantity)),
    new Prisma.Decimal(0),
  );

  await tx.order.update({
    where: { id: orderId },
    data: {
      total,
      version: { increment: 1 },
    },
  });

  return getOrderOrThrow(tx, orderId, companyId);
}

function emitOrder(
  event: string,
  order: OrderDTO,
): void {
  emitRealtime(event, { order }, { companyId: order.companyId });
}

export async function listOrders(
  companyId: string,
  scope: OrderScope = "active",
): Promise<OrderDTO[]> {
  if (scope === "closed-today") {
    const now = new Date();
    const orders = await prisma.order.findMany({
      where: {
        companyId,
        status: "CLOSED",
        closedAt: { gte: startOfDay(now), lte: endOfDay(now) },
      },
      include: orderInclude,
      orderBy: { closedAt: "desc" },
    });
    return orders.map(toOrderDTO);
  }

  if (scope === "all") {
    const orders = await prisma.order.findMany({
      where: { companyId },
      include: orderInclude,
      orderBy: { createdAt: "desc" },
      take: 300,
    });
    return orders.map(toOrderDTO);
  }

  const orders = await prisma.order.findMany({
    where: { companyId, status: { not: "CLOSED" } },
    include: orderInclude,
    orderBy: { createdAt: "asc" },
  });
  return orders.map(toOrderDTO);
}

export async function getOrderById(
  orderId: string,
  companyId: string,
): Promise<OrderDTO> {
  const order = await prisma.order.findFirst({
    where: { id: orderId, companyId },
    include: orderInclude,
  });
  if (!order) {
    throw new ApiError(404, "Comanda não encontrada.", "ORDER_NOT_FOUND");
  }
  return toOrderDTO(order);
}

export async function createOrder(
  input: CreateOrderInput,
  actor: OrderActor,
): Promise<OrderDTO> {
  const order = await prisma.order.create({
    data: {
      customerName: normalizeOptionalText(input.customerName),
      tableNumber: normalizeOptionalText(input.tableNumber),
      attendantId: actor.id,
      companyId: actor.companyId,
      status: "OPEN",
    },
    include: orderInclude,
  });

  const dto = toOrderDTO(order);
  emitOrder(REALTIME_EVENTS.ORDER_CREATED, dto);
  return dto;
}

export async function updateOrderDetails(
  orderId: string,
  input: UpdateOrderInput,
  actor: OrderActor,
): Promise<OrderDTO> {
  const order = await prisma.$transaction(async (tx) => {
    await lockOrder(tx, orderId, actor.companyId);
    const current = await tx.order.findFirst({
      where: { id: orderId, companyId: actor.companyId },
      select: { status: true },
    });
    if (!current) {
      throw new ApiError(404, "Comanda não encontrada.", "ORDER_NOT_FOUND");
    }
    if (current.status === "CLOSED") {
      throw new ApiError(409, "Comandas fechadas não podem ser editadas.", "ORDER_CLOSED");
    }

    const data: Prisma.OrderUpdateInput = { version: { increment: 1 } };
    if (input.customerName !== undefined) {
      data.customerName = normalizeOptionalText(input.customerName);
    }
    if (input.tableNumber !== undefined) {
      data.tableNumber = normalizeOptionalText(input.tableNumber);
    }

    await tx.order.update({ where: { id: orderId }, data });
    return getOrderOrThrow(tx, orderId, actor.companyId);
  });

  const dto = toOrderDTO(order);
  emitOrder(REALTIME_EVENTS.ORDER_UPDATED, dto);
  return dto;
}

export async function addOrderItem(
  orderId: string,
  input: AddOrderItemInput,
  actor: OrderActor,
): Promise<OrderDTO> {
  const order = await prisma.$transaction(async (tx) => {
    await lockOrder(tx, orderId, actor.companyId);
    const current = await tx.order.findFirst({
      where: { id: orderId, companyId: actor.companyId },
      select: { status: true },
    });
    if (!current) {
      throw new ApiError(404, "Comanda não encontrada.", "ORDER_NOT_FOUND");
    }
    if (current.status === "CLOSED") {
      throw new ApiError(409, "Não é possível adicionar itens a uma comanda fechada.", "ORDER_CLOSED");
    }

    const product = await tx.product.findFirst({
      where: { id: input.productId, companyId: actor.companyId },
    });
    if (!product) {
      throw new ApiError(404, "Produto não encontrado.", "PRODUCT_NOT_FOUND");
    }
    if (!product.active) {
      throw new ApiError(422, "Este produto está inativo e não pode ser vendido.", "PRODUCT_INACTIVE");
    }

    const notes = normalizeOptionalText(input.notes);
    const existing = await tx.orderItem.findFirst({
      where: {
        orderId,
        companyId: actor.companyId,
        productId: product.id,
        notes,
      },
    });

    if (existing) {
      const nextQuantity = existing.quantity + input.quantity;
      if (nextQuantity > 999) {
        throw new ApiError(422, "A quantidade máxima por item é 999.", "MAX_QUANTITY");
      }
      await tx.orderItem.update({
        where: { id: existing.id },
        data: {
          quantity: nextQuantity,
          productName: product.name,
          unitPrice: product.price,
        },
      });
    } else {
      await tx.orderItem.create({
        data: {
          orderId,
          productId: product.id,
          productName: product.name,
          unitPrice: product.price,
          quantity: input.quantity,
          notes,
          companyId: actor.companyId,
        },
      });
    }

    return recalcOrderTotal(tx, orderId, actor.companyId);
  });

  const dto = toOrderDTO(order);
  emitOrder(REALTIME_EVENTS.ORDER_UPDATED, dto);
  return dto;
}

export async function updateOrderItem(
  orderId: string,
  itemId: string,
  input: UpdateOrderItemInput,
  actor: OrderActor,
): Promise<OrderDTO> {
  const order = await prisma.$transaction(async (tx) => {
    await lockOrder(tx, orderId, actor.companyId);
    const current = await tx.order.findFirst({
      where: { id: orderId, companyId: actor.companyId },
      select: { status: true },
    });
    if (!current) {
      throw new ApiError(404, "Comanda não encontrada.", "ORDER_NOT_FOUND");
    }
    if (current.status === "CLOSED") {
      throw new ApiError(409, "Não é possível alterar itens de uma comanda fechada.", "ORDER_CLOSED");
    }

    const item = await tx.orderItem.findFirst({
      where: { id: itemId, orderId, companyId: actor.companyId },
      select: { id: true },
    });
    if (!item) {
      throw new ApiError(404, "Item não encontrado nesta comanda.", "ITEM_NOT_FOUND");
    }

    const data: Prisma.OrderItemUpdateInput = {};
    if (input.quantity !== undefined) data.quantity = input.quantity;
    if (input.notes !== undefined) {
      data.notes = normalizeOptionalText(input.notes);
    }

    await tx.orderItem.update({ where: { id: itemId }, data });
    return recalcOrderTotal(tx, orderId, actor.companyId);
  });

  const dto = toOrderDTO(order);
  emitOrder(REALTIME_EVENTS.ORDER_UPDATED, dto);
  return dto;
}

export async function removeOrderItem(
  orderId: string,
  itemId: string,
  actor: OrderActor,
): Promise<OrderDTO> {
  const order = await prisma.$transaction(async (tx) => {
    await lockOrder(tx, orderId, actor.companyId);
    const current = await tx.order.findFirst({
      where: { id: orderId, companyId: actor.companyId },
      select: { status: true },
    });
    if (!current) {
      throw new ApiError(404, "Comanda não encontrada.", "ORDER_NOT_FOUND");
    }
    if (current.status === "CLOSED") {
      throw new ApiError(409, "Não é possível remover itens de uma comanda fechada.", "ORDER_CLOSED");
    }

    const item = await tx.orderItem.findFirst({
      where: { id: itemId, orderId, companyId: actor.companyId },
      select: { id: true },
    });
    if (!item) {
      throw new ApiError(404, "Item não encontrado nesta comanda.", "ITEM_NOT_FOUND");
    }

    await tx.orderItem.delete({ where: { id: itemId } });
    return recalcOrderTotal(tx, orderId, actor.companyId);
  });

  const dto = toOrderDTO(order);
  emitOrder(REALTIME_EVENTS.ORDER_UPDATED, dto);
  return dto;
}

export async function changeOrderStatus(
  orderId: string,
  targetStatus: OrderStatus,
  actor: OrderActor,
): Promise<OrderDTO> {
  if (actor.role === "CASHIER") {
    throw new ApiError(403, "O caixa não pode alterar o status dos pedidos.", "FORBIDDEN");
  }

  const order = await prisma.$transaction(async (tx) => {
    await lockOrder(tx, orderId, actor.companyId);
    const current = await tx.order.findFirst({
      where: { id: orderId, companyId: actor.companyId },
      select: { status: true },
    });
    if (!current) {
      throw new ApiError(404, "Comanda não encontrada.", "ORDER_NOT_FOUND");
    }
    if (current.status === "CLOSED") {
      throw new ApiError(409, "Esta comanda já foi fechada.", "ORDER_CLOSED");
    }
    if (targetStatus === "CLOSED") {
      throw new ApiError(400, "Use o caixa para fechar a comanda.", "USE_CASHIER");
    }

    const currentStatus = current.status as OrderStatus;
    const expectedNext = NEXT_ORDER_STATUS[currentStatus];
    if (expectedNext !== targetStatus) {
      throw new ApiError(
        409,
        `Não é possível alterar a comanda de "${ORDER_STATUS_LABELS[currentStatus]}" para "${ORDER_STATUS_LABELS[targetStatus]}".`,
        "INVALID_TRANSITION",
      );
    }

    if (
      actor.role === "KITCHEN" &&
      !(currentStatus === "PREPARING" && targetStatus === "READY")
    ) {
      throw new ApiError(
        403,
        "A cozinha só pode marcar pedidos em preparo como prontos.",
        "FORBIDDEN",
      );
    }

    if (targetStatus === "PREPARING") {
      const itemCount = await tx.orderItem.count({
        where: { orderId, companyId: actor.companyId },
      });
      if (itemCount === 0) {
        throw new ApiError(
          422,
          "Adicione ao menos um item antes de enviar a comanda para a cozinha.",
          "EMPTY_ORDER",
        );
      }
    }

    const now = new Date();
    const data: Prisma.OrderUpdateInput = {
      status: targetStatus,
      version: { increment: 1 },
    };

    if (targetStatus === "PREPARING") data.preparingAt = now;
    if (targetStatus === "READY") data.readyAt = now;
    if (targetStatus === "DELIVERED") data.deliveredAt = now;

    await tx.order.update({ where: { id: orderId }, data });
    return getOrderOrThrow(tx, orderId, actor.companyId);
  });

  const dto = toOrderDTO(order);
  emitOrder(REALTIME_EVENTS.ORDER_UPDATED, dto);
  return dto;
}

export async function closeOrder(
  orderId: string,
  paymentMethod: PaymentMethod,
  actor: OrderActor,
): Promise<OrderDTO> {
  if (actor.role !== "ADMIN" && actor.role !== "CASHIER") {
    throw new ApiError(403, "Apenas o caixa ou um administrador pode fechar comandas.", "FORBIDDEN");
  }

  const order = await prisma.$transaction(async (tx) => {
    await lockOrder(tx, orderId, actor.companyId);
    const current = await tx.order.findFirst({
      where: { id: orderId, companyId: actor.companyId },
      include: {
        items: {
          where: { companyId: actor.companyId },
          select: { unitPrice: true, quantity: true },
        },
      },
    });
    if (!current) {
      throw new ApiError(404, "Comanda não encontrada.", "ORDER_NOT_FOUND");
    }
    if (current.status === "CLOSED") {
      throw new ApiError(409, "Esta comanda já foi fechada.", "ORDER_CLOSED");
    }
    if (current.items.length === 0) {
      throw new ApiError(422, "Adicione ao menos um item antes de fechar a comanda.", "EMPTY_ORDER");
    }

    const total = current.items.reduce(
      (sum, item) => sum.add(item.unitPrice.mul(item.quantity)),
      new Prisma.Decimal(0),
    );
    if (total.lte(0)) {
      throw new ApiError(422, "O total da comanda precisa ser maior que zero.", "INVALID_TOTAL");
    }

    await tx.order.update({
      where: { id: orderId },
      data: {
        status: "CLOSED",
        total,
        paymentMethod,
        closedAt: new Date(),
        closedById: actor.id,
        version: { increment: 1 },
      },
    });

    return getOrderOrThrow(tx, orderId, actor.companyId);
  });

  const dto = toOrderDTO(order);
  emitOrder(REALTIME_EVENTS.ORDER_CLOSED, dto);
  try {
    await attributeOrderToCampaign(order.id, actor.companyId);
  } catch (error) {
    console.error("[marketing] Falha ao atribuir pedido à campanha:", error);
  }
  return dto;
}
