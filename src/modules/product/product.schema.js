import { z } from 'zod';

export const idParam = z.object({ id: z.coerce.number().int().positive() });

export const listQuery = z.object({
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
  q: z.string().optional(),
  locationId: z.coerce.number().int().positive().optional(),
  category: z.string().optional(),
  available: z.coerce.number().int().min(0).max(1).optional(),
  priceMin: z.coerce.number().int().min(0).optional(),
  priceMax: z.coerce.number().int().min(0).optional(),
  currency: z.enum(['VND', 'USD']).optional(),
});

export const createBody = z.object({
  name: z.string().min(1),
  image: z.string().url().optional().nullable(),
  category: z.string().optional().nullable(),
  description: z.string().optional().nullable(),
  price: z.number().int().min(0),
  currency: z.enum(['VND', 'USD']).optional(),
  quantity: z.number().int().min(0).default(1),
  locationId: z.number().int().positive().optional().nullable(),
  isActive: z.boolean().optional(),
});

export const updateBody = createBody.partial();
