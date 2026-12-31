import { apiRequest } from "@/services/api-client";
import type {
  CategoryDTO,
  CreateProductInput,
  ProductDTO,
  ProductImageUploadOptions,
  UpdateProductInput,
} from "@/types/product";

function buildProductFormData(
  input: UpdateProductInput,
  imageFile?: File | null,
): FormData {
  const formData = new FormData();

  if (input.name !== undefined) formData.append("name", input.name);
  if (input.code !== undefined) formData.append("code", input.code);
  if (input.description !== undefined) {
    formData.append("description", input.description ?? "");
  }
  if (input.price !== undefined) formData.append("price", input.price.toFixed(2));
  if (input.categoryId !== undefined) formData.append("categoryId", input.categoryId);
  if (input.active !== undefined) formData.append("active", String(input.active));
  if (input.isFeatured !== undefined) {
    formData.append("isFeatured", String(input.isFeatured));
  }
  if (input.isPromo !== undefined) formData.append("isPromo", String(input.isPromo));
  if (input.isBestSeller !== undefined) {
    formData.append("isBestSeller", String(input.isBestSeller));
  }
  if (input.isNew !== undefined) formData.append("isNew", String(input.isNew));
  if (input.removeImage !== undefined) {
    formData.append("removeImage", String(input.removeImage));
  }
  if (imageFile) formData.append("image", imageFile);

  return formData;
}

export const productsService = {
  async list(includeInactive = false): Promise<ProductDTO[]> {
    const query = includeInactive ? "?all=1" : "";
    const response = await apiRequest<{ products: ProductDTO[] }>(
      `/api/products${query}`,
    );
    return response.products;
  },

  async create(
    input: CreateProductInput,
    options: ProductImageUploadOptions = {},
  ): Promise<ProductDTO> {
    const response = await apiRequest<{ product: ProductDTO }>("/api/products", {
      method: "POST",
      body: buildProductFormData(input, options.imageFile),
    });
    return response.product;
  },

  async update(
    productId: string,
    input: UpdateProductInput,
    options: ProductImageUploadOptions = {},
  ): Promise<ProductDTO> {
    const response = await apiRequest<{ product: ProductDTO }>(
      `/api/products/${productId}`,
      {
        method: "PATCH",
        body: buildProductFormData(input, options.imageFile),
      },
    );
    return response.product;
  },

  async delete(productId: string): Promise<void> {
    await apiRequest<{ ok: true }>(`/api/products/${productId}`, {
      method: "DELETE",
    });
  },

  async listCategories(): Promise<CategoryDTO[]> {
    const response = await apiRequest<{ categories: CategoryDTO[] }>(
      "/api/categories",
    );
    return response.categories;
  },

  async createCategory(name: string): Promise<CategoryDTO> {
    const response = await apiRequest<{ category: CategoryDTO }>(
      "/api/categories",
      {
        method: "POST",
        body: { name },
      },
    );
    return response.category;
  },

  async deleteCategory(categoryId: string): Promise<void> {
    await apiRequest<{ ok: true }>(`/api/categories/${categoryId}`, {
      method: "DELETE",
    });
  },
};
