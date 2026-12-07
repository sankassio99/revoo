import { applicationDefault, cert, getApps, initializeApp } from "firebase-admin/app";
import { Timestamp, type Firestore } from "firebase-admin/firestore";
import { getFirestore } from "firebase-admin/firestore";

function initializeBackfillDb() {
  const app = getApps()[0] ?? (() => {
    const projectId =
      process.env.FIREBASE_PROJECT_ID ??
      process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ??
      process.env.GCLOUD_PROJECT;
    if (!projectId) {
      throw new Error("FIREBASE_PROJECT_ID must be configured for the professional last-visit backfill.");
    }
    const serviceAccount = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
    let credential = applicationDefault();
    if (serviceAccount) {
      const parsed = JSON.parse(serviceAccount) as {
        client_email: string;
        private_key: string;
      };
      credential = cert({
        projectId,
        clientEmail: parsed.client_email,
        privateKey: parsed.private_key.replace(/\\n/g, "\n"),
      });
    }
    return initializeApp({ credential, projectId });
  })();
  return getFirestore(app);
}

const adminDb = initializeBackfillDb();

type ProfessionalVisitsByCustomer = Map<string, Map<string, Timestamp>>;

export type ProfessionalLastVisitBackfillResult = {
  tenantsScanned: number;
  completedAppointmentsScanned: number;
  customersUpdated: number;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function backfillProfessionalLastVisits(
  db: Firestore = adminDb,
  tenantIds?: string[],
): Promise<ProfessionalLastVisitBackfillResult> {
  const tenants = tenantIds
    ? await db.getAll(...tenantIds.map((tenantId) => db.doc(`tenants/${tenantId}`)))
    : (await db.collection("tenants").get()).docs;
  const result: ProfessionalLastVisitBackfillResult = {
    tenantsScanned: tenants.length,
    completedAppointmentsScanned: 0,
    customersUpdated: 0,
  };

  for (const tenant of tenants) {
    const appointments = await db
      .collection(`tenants/${tenant.id}/appointments`)
      .where("status", "==", "Completed")
      .get();
    const visitsByCustomer: ProfessionalVisitsByCustomer = new Map();

    for (const appointment of appointments.docs) {
      result.completedAppointmentsScanned += 1;
      const customerId: unknown = appointment.get("customerId");
      const professionalId: unknown = appointment.get("professionalId");
      const startAt: unknown = appointment.get("startAtUtc");
      if (
        typeof customerId !== "string" ||
        typeof professionalId !== "string" ||
        !(startAt instanceof Timestamp)
      ) continue;

      const visits = visitsByCustomer.get(customerId) ?? new Map<string, Timestamp>();
      const previous = visits.get(professionalId);
      if (!previous || previous.toMillis() < startAt.toMillis()) {
        visits.set(professionalId, startAt);
      }
      visitsByCustomer.set(customerId, visits);
    }

    for (const [customerId, professionalVisits] of visitsByCustomer) {
      const customerRef = db.doc(
        `tenants/${tenant.id}/customers/${customerId}`,
      );
      const updated = await db.runTransaction(async (transaction) => {
        const customer = await transaction.get(customerRef);
        if (!customer.exists) return false;
        const currentValue: unknown = customer.get("lastVisitByProfessional");
        const mergedVisits = isRecord(currentValue) ? { ...currentValue } : {};
        let changed = false;

        for (const [professionalId, visitAt] of professionalVisits) {
          const currentVisit = mergedVisits[professionalId];
          if (
            currentVisit instanceof Timestamp &&
            currentVisit.toMillis() >= visitAt.toMillis()
          ) continue;
          mergedVisits[professionalId] = visitAt;
          changed = true;
        }

        if (changed) {
          transaction.update(customerRef, {
            lastVisitByProfessional: mergedVisits,
          });
        }
        return changed;
      });
      if (updated) result.customersUpdated += 1;
    }
  }

  return result;
}

if (process.argv[1]?.replace(/\\/g, "/").endsWith("scripts/backfill-professional-last-visits.ts")) {
  backfillProfessionalLastVisits().then((result) => {
    console.info(JSON.stringify(result, null, 2));
  }).catch((error: unknown) => {
    console.error("Professional last-visit backfill failed.", error);
    process.exitCode = 1;
  });
}
