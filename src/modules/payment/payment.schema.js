import { z } from 'zod';

export const idParam = z.object({ id: z.coerce.number().int().positive() });
export const orderIdParam = z.object({ id: z.coerce.number().int().positive() });

export const createBody = z.object({
  amount: z.number().int(),                                // có thể âm = REFUND
  currency: z.enum(['VND', 'USD']),
  method: z.enum(['CASH', 'BANK_TRANSFER', 'MOMO', 'VNPAY', 'CARD']),
  kind: z.enum(['DEPOSIT', 'PAYMENT', 'EXTRA_FEE', 'REFUND']),
  referenceNo: z.string().optional().nullable(),
  paidAt: z.string().datetime().optional(),
  note: z.string().optional().nullable(),
});
