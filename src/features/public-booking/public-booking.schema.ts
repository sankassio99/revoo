import { z } from "zod";
import { tenantIdSchema } from "@/lib/validation/common";

const datePattern = /^(\d{4})-(\d{2})-(\d{2})$/;
const localStartPattern = /^(\d{4})-(\d{2})-(\d{2})T([01]\d|2[0-3]):([0-5]\d)$/;
export const publicRecordIdSchema = z.string().min(1).max(128);

function isCalendarDate(value: string) {
  const match = datePattern.exec(value);
  if (!match) return false;
  const [, year, month, day] = match;
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  date.setUTCFullYear(Number(year));
  return Number(year) >= 1 && date.toISOString().slice(0, 10) === value;
}

export const publicTenantIdSchema = tenantIdSchema;
export const publicServiceIdsSchema = z.array(publicRecordIdSchema).min(1).max(20)
  .refine((ids) => new Set(ids).size === ids.length, "Select each service once.");
export const publicDateSchema = z.string().refine(isCalendarDate, "Enter a valid YYYY-MM-DD date.");
export const publicLocalTimeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Enter a valid HH:mm local time.");
export const publicLocalStartSchema = z.string().refine(
  (value) => localStartPattern.test(value) && isCalendarDate(value.slice(0, 10)),
  "Enter a valid YYYY-MM-DDTHH:mm local start.",
);
export const publicClientEmailSchema = z.string().trim().email().max(254);

const publicAvailabilityBaseSchema = z.object({
  professionalId: publicRecordIdSchema,
  serviceIds: publicServiceIdsSchema.optional(),
});

const publicAvailabilityDateSchema = publicAvailabilityBaseSchema.extend({
  date: publicDateSchema,
}).strict();

function isAvailabilityRangeWithinCalendarWindow(startDate: string, endDate: string) {
  const start = Date.parse(`${startDate}T00:00:00.000Z`);
  const end = Date.parse(`${endDate}T00:00:00.000Z`);
  const days = (end - start) / 86_400_000;
  return Number.isInteger(days) && days >= 0 && days <= 41;
}

const publicAvailabilityRangeSchema = publicAvailabilityBaseSchema.extend({
  startDate: publicDateSchema,
  endDate: publicDateSchema,
}).strict().refine(
  ({ startDate, endDate }) => isAvailabilityRangeWithinCalendarWindow(startDate, endDate),
  { message: "Choose a valid date range of up to 42 days." },
);

export const publicAvailabilityQuerySchema = z.union([
  publicAvailabilityDateSchema,
  publicAvailabilityRangeSchema,
]);

export const publicAppointmentInputSchema = z.object({
  email: publicClientEmailSchema,
  professionalId: publicRecordIdSchema,
  serviceIds: publicServiceIdsSchema,
  localStart: publicLocalStartSchema,
}).strict();

export const publicClientRegistrationSchema = z.object({
  email: publicClientEmailSchema,
  name: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(7).max(24).refine(
    (value) => value.replace(/\D/g, "").length >= 7,
    "Enter a phone number with at least seven digits.",
  ).optional(),
}).strict();
