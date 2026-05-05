import { z } from 'zod';

export const idParam = z.object({ id: z.coerce.number().int().positive() });

export const createBody = z.object({
  status: z.string().min(1).max(50),
  label: z.string().min(1),
  backup1: z.string().optional().nullable(),
  backup2: z.string().optional().nullable(),
});

export const updateBody = createBody.partial();
