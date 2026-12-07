import { z } from "zod";

export const invitationInputSchema = z.object({
  email: z.string().trim().email().max(254),
  professionalId: z.string().min(1).max(128).optional(),
});

export const invitationActionSchema = z.object({
  action: z.literal("revoke"),
  invitationId: z.string().regex(/^[a-f0-9]{64}$/),
});

export const memberProfessionalAssignmentSchema = z.object({
  userId: z.string().min(1).max(128),
  professionalId: z.string().min(1).max(128).nullable(),
}).strict();

export const memberRoleChangeSchema = z.object({
  action: z.literal("change-role"),
  userId: z.string().min(1).max(128),
  role: z.enum(["owner", "staff"]),
}).strict();
