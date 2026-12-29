export interface CategoryDTO {
  id: string;
  name: string;
  productCount?: number;
}

export interface ProductDTO {
  id: string;
  name: string;
  code: string;
  price: number;
  imageUrl: string | null;
  thumbnailUrl: string | null;
  active: boolean;
  categoryId: string;
  category: CategoryDTO;
  createdAt: string;
  updatedAt: string;
}

export interface CreateProductInput {
  name: string;
  code: string;
  price: number;
  categoryId: string;
  active: boolean;
}

export interface UpdateProductInput extends Partial<CreateProductInput> {
  removeImage?: boolean;
}

export interface ProductImageUploadOptions {
  imageFile?: File | null;
}
