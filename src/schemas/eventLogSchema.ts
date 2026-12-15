import z from "zod";

export const basePagination = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const paginationSchema = basePagination.extend({
  status: z.enum(["SUCCESS","FAILED"]).optional(),
});

export interface PaginationData {
  page: number;
  limit: number;
}

export function getPaginationData(input: PaginationData) {
  const skip = (input.page - 1) * input.limit;
  return {
    take: input.limit,
    skip,
  };
}

export function getPaginationMeta(input: PaginationData, total: number) {
  return {
    page: input.page,
    limit: input.limit,
    total,
    totalPages: Math.ceil(total / input.limit),
  };
}

export const idParamsSchema = z.object({
  id: z.uuid(),
});
