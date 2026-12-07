import { NextResponse } from "next/server";
import { calculateStaffAvailability, StaffAvailabilityError } from "@/features/appointments/staff-availability.service";
import { getSessionUser } from "@/lib/auth/session";
import { WorkspaceProfessionalAccessError } from "@/lib/auth/authorization";
import { logger } from "@/lib/observability/logger";

type RouteContext = { params: Promise<{ tenantId: string }> };

export async function GET(request: Request, { params }: RouteContext) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in to view appointment availability." }, { status: 401 });
  }

  const url = new URL(request.url);
  const serviceIds = url.searchParams.getAll("serviceIds");
  const input = {
    startDate: url.searchParams.get("startDate"),
    endDate: url.searchParams.get("endDate"),
    professionalId: url.searchParams.get("professionalId") ?? undefined,
    ...(serviceIds.length ? { serviceIds } : {}),
  };

  const { tenantId } = await params;
  try {
    const availability = await calculateStaffAvailability(user, tenantId, input);
    return NextResponse.json(availability);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown failure";
    const status = error instanceof StaffAvailabilityError
      ? error.status
      : message.includes("do not have access") ||
          error instanceof WorkspaceProfessionalAccessError
        ? 403
        : 500;
    if (status === 500) {
      logger.error("appointment.availability_failed", { tenantId, userId: user.uid, message });
    }
    return NextResponse.json(
      { error: status === 500 ? "Availability could not be loaded." : message },
      { status },
    );
  }
}
