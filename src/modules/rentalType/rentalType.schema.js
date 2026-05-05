import { z } from 'zod';

export const idParam = z.object({ id: z.coerce.number().int().positive() });

export const createBody = z.object({
  name: z.enum(['HOURLY', 'DAILY']),
  label: z.string().min(1),
  unitHours: z.number().int().positive(),
});

export const updateBody = createBody.partial();
