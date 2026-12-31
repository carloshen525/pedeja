import { Prisma } from "@prisma/client";
import { ApiError } from "@/lib/http";
import {
  categoryInclude,
  productInclude,
  toCategoryDTO,
  toProductDTO,
} from "@/lib/mappers";
import { prisma } from "@/lib/prisma";
import { REALTIME_EVENTS } from "@/lib/realtime";
import { emitRealtime } from "@/lib/socket-server";
import {
  deleteProductImageFiles,
  removeStoredProductImagePaths,
  saveProductImage,
  type StoredProductImage,
} from "@/services/server/product-images";
import { assertCanAddProduct } from "@/services/server/plan-limits";
import type {
  CategoryDTO,
  CreateProductInput,
  ProductDTO,
  ProductImageUploadOptions,
  UpdateProductInput,
} from "@/types/product";

function isUniqueConstraintError(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  );
}

function isForeignKeyConstraintError(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2003"
  );
}

const PRODUCT_HAS_ORDERS_MESSAGE =
  "Este produto já possui vendas registradas e não pode ser excluído. Desative-o para removê-lo do catálogo.";

function emitCatalogUpdated(
  companyId: string,
  entity: "product" | "category",
  action: "created" | "updated" | "deleted",
): void {
  emitRealtime(
    REALTIME_EVENTS.CATALOG_UPDATED,
    { entity, action },
    { companyId },
  );
}

export async function listProducts(
  companyId: string,
  options: { includeInactive?: boolean } = {},
): Promise<ProductDTO[]> {
  const products = await prisma.product.findMany({
    where: {
      companyId,
      ...(options.includeInactive ? {} : { active: true }),
    },
    include: productInclude,
    orderBy: { name: "asc" },
  });
  return products.map(toProductDTO);
}

export async function listCategories(companyId: string): Promise<CategoryDTO[]> {
  const categories = await prisma.category.findMany({
    where: { companyId },
    include: categoryInclude,
    orderBy: { name: "asc" },
  });
  return categories.map(toCategoryDTO);
}

export async function createProduct(
  companyId: string,
  input: CreateProductInput,
  options: ProductImageUploadOptions = {},
): Promise<ProductDTO> {
  const category = await prisma.category.findFirst({
    where: { id: input.categoryId, companyId },
    select: { id: true },
  });
  if (!category) {
    throw new ApiError(422, "Categoria não encontrada.", "CATEGORY_NOT_FOUND");
  }

  const codeConflict = await prisma.product.findUnique({
    where: { companyId_code: { companyId, code: input.code } },
    select: { id: true },
  });
  if (codeConflict) {
    throw new ApiError(409, "Já existe um produto com este código.", "CODE_IN_USE");
  }

  await assertCanAddProduct(companyId);

  let storedImage: StoredProductImage | null = null;
  if (options.imageFile) {
    storedImage = await saveProductImage(options.imageFile);
  }

  try {
    const product = await prisma.product.create({
      data: {
        name: input.name,
        code: input.code,
        description: input.description ?? null,
        price: new Prisma.Decimal(input.price.toFixed(2)),
        categoryId: input.categoryId,
        companyId,
        active: input.active,
        isFeatured: input.isFeatured ?? false,
        isPromo: input.isPromo ?? false,
        isBestSeller: input.isBestSeller ?? false,
        isNew: input.isNew ?? false,
        imageUrl: storedImage?.imageUrl ?? null,
      },
      include: productInclude,
    });
    const dto = toProductDTO(product);
    emitCatalogUpdated(companyId, "product", "created");
    return dto;
  } catch (error) {
    if (storedImage) {
      await removeStoredProductImagePaths([
        storedImage.mainPath,
        storedImage.thumbPath,
      ]);
    }
    if (isUniqueConstraintError(error)) {
      throw new ApiError(409, "Já existe um produto com este código.", "CODE_IN_USE");
    }
    throw error;
  }
}

export async function updateProduct(
  companyId: string,
  productId: string,
  input: UpdateProductInput,
  options: ProductImageUploadOptions = {},
): Promise<ProductDTO> {
  const existing = await prisma.product.findFirst({
    where: { id: productId, companyId },
    select: { id: true, imageUrl: true },
  });
  if (!existing) {
    throw new ApiError(404, "Produto não encontrado.", "PRODUCT_NOT_FOUND");
  }

  if (input.categoryId !== undefined) {
    const category = await prisma.category.findFirst({
      where: { id: input.categoryId, companyId },
      select: { id: true },
    });
    if (!category) {
      throw new ApiError(422, "Categoria não encontrada.", "CATEGORY_NOT_FOUND");
    }
  }

  if (input.code !== undefined) {
    const codeConflict = await prisma.product.findFirst({
      where: { companyId, code: input.code, id: { not: productId } },
      select: { id: true },
    });
    if (codeConflict) {
      throw new ApiError(409, "Já existe um produto com este código.", "CODE_IN_USE");
    }
  }

  let storedImage: StoredProductImage | null = null;
  if (options.imageFile) {
    storedImage = await saveProductImage(options.imageFile);
  }

  const data: Prisma.ProductUncheckedUpdateInput = {};
  if (input.name !== undefined) data.name = input.name;
  if (input.code !== undefined) data.code = input.code;
  if (input.description !== undefined) data.description = input.description;
  if (input.price !== undefined) data.price = new Prisma.Decimal(input.price.toFixed(2));
  if (input.categoryId !== undefined) data.categoryId = input.categoryId;
  if (input.active !== undefined) data.active = input.active;
  if (input.isFeatured !== undefined) data.isFeatured = input.isFeatured;
  if (input.isPromo !== undefined) data.isPromo = input.isPromo;
  if (input.isBestSeller !== undefined) data.isBestSeller = input.isBestSeller;
  if (input.isNew !== undefined) data.isNew = input.isNew;
  if (storedImage) {
    data.imageUrl = storedImage.imageUrl;
  } else if (input.removeImage) {
    data.imageUrl = null;
  }

  try {
    const product = await prisma.product.update({
      where: { id: productId },
      data,
      include: productInclude,
    });
    const dto = toProductDTO(product);

    if (existing.imageUrl && existing.imageUrl !== product.imageUrl) {
      await deleteProductImageFiles(existing.imageUrl);
    }

    emitCatalogUpdated(companyId, "product", "updated");
    return dto;
  } catch (error) {
    if (storedImage) {
      await removeStoredProductImagePaths([
        storedImage.mainPath,
        storedImage.thumbPath,
      ]);
    }
    if (isUniqueConstraintError(error)) {
      throw new ApiError(409, "Já existe um produto com este código.", "CODE_IN_USE");
    }
    throw error;
  }
}

export async function deleteProduct(
  companyId: string,
  productId: string,
): Promise<void> {
  const existing = await prisma.product.findFirst({
    where: { id: productId, companyId },
    select: {
      id: true,
      imageUrl: true,
      _count: { select: { orderItems: true } },
    },
  });
  if (!existing) {
    throw new ApiError(404, "Produto não encontrado.", "PRODUCT_NOT_FOUND");
  }
  if (existing._count.orderItems > 0) {
    throw new ApiError(409, PRODUCT_HAS_ORDERS_MESSAGE, "PRODUCT_HAS_ORDERS");
  }

  try {
    await prisma.product.delete({ where: { id: productId } });
  } catch (error) {
    if (isForeignKeyConstraintError(error)) {
      throw new ApiError(409, PRODUCT_HAS_ORDERS_MESSAGE, "PRODUCT_HAS_ORDERS");
    }
    throw error;
  }

  await deleteProductImageFiles(existing.imageUrl);
  emitCatalogUpdated(companyId, "product", "deleted");
}

export async function createCategory(
  companyId: string,
  name: string,
): Promise<CategoryDTO> {
  const conflict = await prisma.category.findFirst({
    where: {
      companyId,
      name: { equals: name, mode: "insensitive" },
    },
    select: { id: true },
  });
  if (conflict) {
    throw new ApiError(409, "Já existe uma categoria com este nome.", "CATEGORY_IN_USE");
  }

  try {
    const category = await prisma.category.create({
      data: { name, companyId },
      include: categoryInclude,
    });
    const dto = toCategoryDTO(category);
    emitCatalogUpdated(companyId, "category", "created");
    return dto;
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new ApiError(409, "Já existe uma categoria com este nome.", "CATEGORY_IN_USE");
    }
    throw error;
  }
}

export async function deleteCategory(
  companyId: string,
  categoryId: string,
): Promise<void> {
  const category = await prisma.category.findFirst({
    where: { id: categoryId, companyId },
    include: categoryInclude,
  });
  if (!category) {
    throw new ApiError(404, "Categoria não encontrada.", "CATEGORY_NOT_FOUND");
  }
  if (category._count.products > 0) {
    throw new ApiError(
      409,
      "Esta categoria possui produtos vinculados. Altere-os antes de excluí-la.",
      "CATEGORY_HAS_PRODUCTS",
    );
  }

  await prisma.category.delete({ where: { id: categoryId } });
  emitCatalogUpdated(companyId, "category", "deleted");
}
