import { Prisma } from "@prisma/client";
import { buildProductThumbnailUrl } from "@/lib/product-images";
import { roundMoney } from "@/lib/utils";
import type { OrderDTO, OrderStatus, PaymentMethod } from "@/types/order";
import type { CategoryDTO, ProductDTO } from "@/types/product";
import type { UserDTO } from "@/types/user";
import type { Role } from "@/lib/permissions";

export const orderInclude = Prisma.validator<Prisma.OrderInclude>()({
  items: {
    orderBy: { createdAt: "asc" },
    include: { product: { select: { imageUrl: true } } },
  },
  attendant: { select: { id: true, name: true } },
  closedBy: { select: { id: true, name: true } },
});

export type OrderWithRelations = Prisma.OrderGetPayload<{
  include: typeof orderInclude;
}>;

export function toOrderDTO(order: OrderWithRelations): OrderDTO {
  return {
    id: order.id,
    companyId: order.companyId,
    number: order.number,
    customerName: order.customerName,
    tableNumber: order.tableNumber,
    status: order.status as OrderStatus,
    total: roundMoney(Number(order.total)),
    version: order.version,
    attendant: order.attendant,
    closedBy: order.closedBy,
    paymentMethod: (order.paymentMethod as PaymentMethod | null) ?? null,
    preparingAt: order.preparingAt ? order.preparingAt.toISOString() : null,
    readyAt: order.readyAt ? order.readyAt.toISOString() : null,
    deliveredAt: order.deliveredAt ? order.deliveredAt.toISOString() : null,
    closedAt: order.closedAt ? order.closedAt.toISOString() : null,
    createdAt: order.createdAt.toISOString(),
    updatedAt: order.updatedAt.toISOString(),
    items: order.items.map((item) => {
      const unitPrice = Number(item.unitPrice);
      const imageUrl = item.product?.imageUrl ?? null;
      return {
        id: item.id,
        productId: item.productId,
        productName: item.productName,
        imageUrl,
        thumbnailUrl: buildProductThumbnailUrl(imageUrl),
        quantity: item.quantity,
        unitPrice,
        notes: item.notes,
        total: roundMoney(Number(item.unitPrice.mul(item.quantity))),
      };
    }),
  };
}

export const productInclude = Prisma.validator<Prisma.ProductInclude>()({
  category: { select: { id: true, name: true } },
});

export type ProductWithCategory = Prisma.ProductGetPayload<{
  include: typeof productInclude;
}>;

export function toProductDTO(product: ProductWithCategory): ProductDTO {
  return {
    id: product.id,
    name: product.name,
    code: product.code,
    description: product.description,
    price: Number(product.price),
    imageUrl: product.imageUrl,
    thumbnailUrl: buildProductThumbnailUrl(product.imageUrl),
    active: product.active,
    isFeatured: product.isFeatured,
    isPromo: product.isPromo,
    isBestSeller: product.isBestSeller,
    isNew: product.isNew,
    categoryId: product.categoryId,
    category: {
      id: product.category.id,
      name: product.category.name,
    },
    createdAt: product.createdAt.toISOString(),
    updatedAt: product.updatedAt.toISOString(),
  };
}

export const categoryInclude = Prisma.validator<Prisma.CategoryInclude>()({
  _count: { select: { products: true } },
});

export type CategoryWithCount = Prisma.CategoryGetPayload<{
  include: typeof categoryInclude;
}>;

export function toCategoryDTO(category: CategoryWithCount): CategoryDTO {
  return {
    id: category.id,
    name: category.name,
    productCount: category._count.products,
  };
}

export const userPublicSelect = Prisma.validator<Prisma.UserSelect>()({
  id: true,
  name: true,
  username: true,
  email: true,
  role: true,
  active: true,
  lastAccessAt: true,
  createdAt: true,
  updatedAt: true,
});

export type PublicUser = Prisma.UserGetPayload<{
  select: typeof userPublicSelect;
}>;

export function toUserDTO(user: PublicUser): UserDTO {
  return {
    id: user.id,
    name: user.name,
    username: user.username,
    email: user.email,
    role: user.role as Role,
    active: user.active,
    lastAccessAt: user.lastAccessAt ? user.lastAccessAt.toISOString() : null,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  };
}
