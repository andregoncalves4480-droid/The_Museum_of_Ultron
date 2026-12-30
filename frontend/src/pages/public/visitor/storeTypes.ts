export type StoreSortField = "nome" | "preco" | "data";
export type StoreSortDirection = "asc" | "desc";

export interface StoreProduct {
  _id: string;
  nome: string;
  descricao: string;
  categoria: string;
  preco: number;
  stock: number;
  imagem?: string | null;
}

export interface CartItem extends StoreProduct {
  quantidade: number;
}

export interface StoreFilters {
  pesquisa: string;
  categoria: string;
  precoMin: string;
  precoMax: string;
  ordenarPor: StoreSortField;
  ordem: StoreSortDirection;
}
