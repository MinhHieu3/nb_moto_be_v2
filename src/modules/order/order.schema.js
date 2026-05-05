import { z } from 'zod';

export const idParam = z.object({ id: z.coerce.number().int().positive() });

export const listQuery = z.object({
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
  q: z.string().optional(),
  phone: z.string().optional(),
  statusId: z.coerce.number().int().positive().optional(),
  paymentStatus: z.enum(['UNPAID', 'PARTIAL', 'PAID', 'REFUNDED']).optional(),
  locationId: z.coerce.number().int().positive().optional(),
  productId: z.coerce.number().int().positive().optional(),
  pickupFrom: z.string().optional(),
  pickupTo: z.string().optional(),
  currency: z.enum(['VND', 'USD']).optional(),
  sort: z.string().optional(),
});

const customerSchema = z.object({
  name: z.string().min(1),
  phone: z.string().min(1),
  email: z.string().email().optional().nullable(),
  cccd: z.string().min(1),
  address: z.string().optional().nullable(),
  cccdImageFront: z.string().url().optional().nullable(),
  cccdImageBack:  z.string().url().optional().nullable(),
  driverLicenseNo: z.string().optional().nullable(),
  driverLicenseImage: z.string().url().optional().nullable(),
});

const vehicleCheckPickup = z.object({
  odometerPickup: z.number().int().min(0).optional().nullable(),
  fuelLevelPickup: z.number().int().min(0).max(100).optional().nullable(),
  vehicleConditionPickup: z.string().optional().nullable(),
  pickupImageUrls: z.array(z.string().url()).optional().nullable(),
}).optional();

export const createBody = z.object({
  customer: customerSchema,
  productId: z.number().int().positive(),
  locationId: z.number().int().positive(),
  rentalTypeId: z.number().int().positive(),
  rentalStatusId: z.number().int().positive().default(1),
  pickupAt: z.string().datetime(),
  returnAt: z.string().datetime(),
  rentalUnits: z.number().int().positive(),
  currency: z.enum(['VND', 'USD']).optional(),
  unitPrice: z.number().int().min(0),
  discountAmount: z.number().int().min(0).default(0),
  extraFeeAmount: z.number().int().min(0).default(0),
  extraFeeNote: z.string().optional().nullable(),
  depositAmount: z.number().int().min(0).default(0),
  paymentMethod: z.enum(['CASH', 'BANK_TRANSFER', 'MOMO', 'VNPAY', 'CARD']).optional().nullable(),
  vehicleCheck: vehicleCheckPickup,
  note: z.string().optional().nullable(),
});

export const updateBody = z.object({
  customer: customerSchema.partial().optional(),
  pickupAt: z.string().datetime().optional(),
  returnAt: z.string().datetime().optional(),
  rentalUnits: z.number().int().positive().optional(),
  unitPrice: z.number().int().min(0).optional(),
  discountAmount: z.number().int().min(0).optional(),
  extraFeeAmount: z.number().int().min(0).optional(),
  extraFeeNote: z.string().optional().nullable(),
  paymentMethod: z.enum(['CASH', 'BANK_TRANSFER', 'MOMO', 'VNPAY', 'CARD']).optional().nullable(),
  note: z.string().optional().nullable(),
});

export const checkOutBody = z.object({
  odometerPickup: z.number().int().min(0).optional(),
  fuelLevelPickup: z.number().int().min(0).max(100).optional(),
  vehicleConditionPickup: z.string().optional(),
  pickupImageUrls: z.array(z.string().url()).optional(),
});

export const checkInBody = z.object({
  actualReturnAt: z.string().datetime().optional(),
  odometerReturn: z.number().int().min(0).optional(),
  fuelLevelReturn: z.number().int().min(0).max(100).optional(),
  vehicleConditionReturn: z.string().optional(),
  returnImageUrls: z.array(z.string().url()).optional(),
  extraFeeAmount: z.number().int().min(0).optional(),
  extraFeeNote: z.string().optional().nullable(),
});

export const cancelBody = z.object({
  reason: z.string().optional(),
});

export const changeProductBody = z.object({
  productId: z.number().int().positive(),
});
