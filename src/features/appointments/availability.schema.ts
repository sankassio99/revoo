import { z } from "zod";
import {
  publicDateSchema,
  publicRecordIdSchema,
  publicServiceIdsSchema,
} from "@/features/public-booking/public-booking.schema";

function isRangeWithinCalendarWindow(startDate: string, endDate: string) {
  const start = Date.parse(`${startDate}T00:00:00.000Z`);
  const end = Date.parse(`${endDate}T00:00:00.000Z`);
  const days = (end - start) / 86_400_000;
  return Number.isInteger(days) && days >= 0 && days <= 41;
}

export const staffAvailabilityQuerySchema = z.object({
  startDate: publicDateSchema,
  endDate: publicDateSchema,
  professionalId: publicRecordIdSchema.optional(),
  serviceIds: publicServiceIdsSchema.optional(),
}).strict().refine(
  (value) => isRangeWithinCalendarWindow(value.startDate, value.endDate),
  { message: "Choose a valid date range of up to 42 days." },
).refine(
  (value) => !value.serviceIds || Boolean(value.professionalId),
  { message: "Choose a professional before checking selected services." },
);
