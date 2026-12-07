import "server-only";

import { FieldPath, FieldValue, Timestamp } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import type { SessionUser } from "@/lib/auth/session";
import {
  requireWorkspaceMember,
  requireWorkspaceProfessional,
} from "@/lib/auth/authorization";
import {
  customerInputSchema,
  customerSearchTerms,
  normalizeCustomerSearch,
  customerUpdateSchema,
  type CommunicationPreferences,
} from "@/features/customers/customer.schema";
import { customerEmailIndexKey, normalizeCustomerEmail } from "@/features/customers/customer-email-index";

export type CustomerRecord = {
  id: string;
  name: string;
  phone: string;
  lastVisitAt: Date | null;
  email: string | null;
  notes: string;
  communicationPreferences: CommunicationPreferences;
};

export type CustomerPageCursor = {
  name: string;
  id: string;
};

const customerPageSize = 20;

function toCustomerRecord(id: string, value: FirebaseFirestore.DocumentData): CustomerRecord {
  return {
    id,
    name: typeof value.name === "string" ? value.name : "Unnamed customer",
    phone: typeof value.phone === "string" ? value.phone : "",
    lastVisitAt:
      value.lastVisitAt instanceof Timestamp
        ? value.lastVisitAt.toDate()
        : value.lastVisitAt instanceof Date
          ? value.lastVisitAt
          : null,
    email: typeof value.email === "string" ? value.email : null,
    notes: typeof value.notes === "string" ? value.notes : "",
    communicationPreferences: {
      whatsappService: value.communicationPreferences?.whatsappService ?? "unknown",
      whatsappMarketing: value.communicationPreferences?.whatsappMarketing ?? "unknown",
      emailMarketing: value.communicationPreferences?.emailMarketing ?? "unknown",
    },
  };
}

function consentEvents(
  userId: string,
  preferences: CommunicationPreferences,
  method: string,
) {
  return Object.entries(preferences)
    .filter(([, state]) => state !== "unknown")
    .map(([key, state]) => {
      const [channel, purpose] = key === "whatsappService"
        ? ["whatsapp", "service"]
        : key === "whatsappMarketing"
          ? ["whatsapp", "marketing"]
          : ["email", "marketing"];
      return {
        state,
        purpose,
        channel,
        capturedAt: Timestamp.now(),
        source: userId,
        method,
      };
    });
}

export async function listCustomers(
  user: SessionUser,
  tenantId: string,
  search = "",
) {
  await requireWorkspaceMember(user, tenantId);
  const collection = adminDb.collection(`tenants/${tenantId}/customers`);
  const normalizedSearch = normalizeCustomerSearch(search);
  if (normalizedSearch) {
    const phoneDigits = search.replace(/\D/g, "");
    const terms = [...new Set([normalizedSearch, phoneDigits].filter(Boolean))];
    const results = await Promise.all(
      terms.map((term) =>
        collection
          .where("isArchived", "==", false)
          .where("searchTerms", "array-contains", term)
          .limit(100)
          .get(),
      ),
    );
    const documents = new Map(results.flatMap((result) => result.docs).map((doc) => [doc.id, doc]));
    return [...documents.values()]
      .map((customer) => toCustomerRecord(customer.id, customer.data()));
  }

  const snapshot = await collection
    .where("isArchived", "==", false)
    .orderBy("name")
    .limit(100)
    .get();
  return snapshot.docs
    .map((customer) => toCustomerRecord(customer.id, customer.data()));
}

export async function listCustomerPage(
  user: SessionUser,
  tenantId: string,
  cursor?: CustomerPageCursor,
) {
  await requireWorkspaceMember(user, tenantId);
  const collection = adminDb.collection(`tenants/${tenantId}/customers`);
  let query = collection
    .where("isArchived", "==", false)
    .orderBy("name")
    .orderBy(FieldPath.documentId());
  if (cursor) query = query.startAfter(cursor.name, cursor.id);

  const snapshot = await query.limit(customerPageSize + 1).get();
  const page = snapshot.docs.slice(0, customerPageSize);
  const last = page.at(-1);
  return {
    customers: page.map((customer) => toCustomerRecord(customer.id, customer.data())),
    nextCursor:
      snapshot.docs.length > customerPageSize && last
        ? { name: String(last.get("name")), id: last.id }
        : null,
  };
}

export async function listRecentCustomers(
  user: SessionUser,
  tenantId: string,
  limit = 6,
) {
  await requireWorkspaceMember(user, tenantId);
  const snapshot = await adminDb
    .collection(`tenants/${tenantId}/customers`)
    .where("isArchived", "==", false)
    .orderBy("lastVisitAt", "desc")
    .limit(limit)
    .get();
  return snapshot.docs.map((customer) =>
    toCustomerRecord(customer.id, customer.data()),
  );
}

export async function createCustomer(
  user: SessionUser,
  tenantId: string,
  input: unknown,
) {
  await requireWorkspaceMember(user, tenantId);
  const parsed = customerInputSchema.safeParse(input);
  if (!parsed.success) {
    throw new Error("Enter a customer name, valid phone number, and optional valid email.");
  }

  const name = parsed.data.name;
  const phone = parsed.data.phone ?? "";
  const nameNormalized = normalizeCustomerSearch(name);
  const phoneNormalized = phone.replace(/\D/g, "");
  if (phoneNormalized && phoneNormalized.length < 7) {
    throw new Error("Enter a phone number with at least seven digits.");
  }

  const customers = adminDb.collection(`tenants/${tenantId}/customers`);
  const [sameName, samePhone] = await Promise.all([
    customers.where("nameNormalized", "==", nameNormalized).get(),
    phoneNormalized
      ? customers.where("phoneNormalized", "==", phoneNormalized).get()
      : Promise.resolve(null),
  ]);
  const possibleDuplicate = [...sameName.docs, ...(samePhone?.docs ?? [])].some(
    (customer) =>
      customer.get("isArchived") !== true &&
      customer.get("archivedAt") === undefined,
  );

  const customer = customers.doc();
  const communicationPreferences: CommunicationPreferences = {
    whatsappService: parsed.data.communicationPreferences?.whatsappService ?? "unknown",
    whatsappMarketing: parsed.data.communicationPreferences?.whatsappMarketing ?? "unknown",
    emailMarketing: parsed.data.communicationPreferences?.emailMarketing ?? "unknown",
  };
  const events = consentEvents(
    user.uid,
    communicationPreferences,
    parsed.data.consentMethod ?? "other",
  );
  const record = {
    name,
    phone,
    phoneNormalized,
    nameNormalized,
    searchTerms: customerSearchTerms(name, phone),
    isArchived: false,
    email: parsed.data.email || null,
    notes: parsed.data.notes ?? "",
    communicationPreferences,
    consentEvidence: events,
    createdBy: user.uid,
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  };
  const email = parsed.data.email ? normalizeCustomerEmail(parsed.data.email) : null;
  await adminDb.runTransaction(async (transaction) => {
    const index = email
      ? adminDb.doc(`tenants/${tenantId}/customerEmailIndex/${customerEmailIndexKey(email)}`)
      : null;
    const indexSnapshot = index ? await transaction.get(index) : null;
    transaction.create(customer, record);
    if (index && indexSnapshot) {
      transaction.set(index, indexSnapshot.exists
        ? { status: "ambiguous", updatedAt: FieldValue.serverTimestamp() }
        : { status: "active", customerId: customer.id, updatedAt: FieldValue.serverTimestamp() });
    }
  });

  return { id: customer.id, possibleDuplicate };
}

export async function updateCustomer(
  user: SessionUser,
  tenantId: string,
  customerId: string,
  input: unknown,
) {
  await requireWorkspaceMember(user, tenantId);
  const parsed = customerUpdateSchema.safeParse(input);
  if (!parsed.success || Object.keys(parsed.data).length === 0) {
    throw new Error("Provide valid customer details to update.");
  }

  const customer = adminDb.doc(`tenants/${tenantId}/customers/${customerId}`);
  const existing = await customer.get();
  if (!existing.exists || existing.get("isArchived") === true || existing.get("archivedAt") !== undefined) {
    throw new Error("Customer not found.");
  }

  const name = parsed.data.name ?? String(existing.get("name") ?? "");
  const phone = parsed.data.phone ?? String(existing.get("phone") ?? "");
  const nameNormalized = normalizeCustomerSearch(name);
  const phoneNormalized = phone.replace(/\D/g, "");
  if (phoneNormalized && phoneNormalized.length < 7) {
    throw new Error("Enter a phone number with at least seven digits.");
  }

  const customers = adminDb.collection(`tenants/${tenantId}/customers`);
  const [sameName, samePhone] = await Promise.all([
    customers.where("nameNormalized", "==", nameNormalized).get(),
    phoneNormalized
      ? customers.where("phoneNormalized", "==", phoneNormalized).get()
      : Promise.resolve(null),
  ]);
  const possibleDuplicate = [...sameName.docs, ...(samePhone?.docs ?? [])].some(
    (candidate) =>
      candidate.id !== customerId &&
      candidate.get("isArchived") !== true &&
      candidate.get("archivedAt") === undefined,
  );

  const existingPreferences = existing.get("communicationPreferences") ?? {};
  const communicationPreferences: CommunicationPreferences = {
    whatsappService:
      parsed.data.communicationPreferences?.whatsappService ??
      existingPreferences.whatsappService ??
      "unknown",
    whatsappMarketing:
      parsed.data.communicationPreferences?.whatsappMarketing ??
      existingPreferences.whatsappMarketing ??
      "unknown",
    emailMarketing:
      parsed.data.communicationPreferences?.emailMarketing ??
      existingPreferences.emailMarketing ??
      "unknown",
  };
  const preferenceChanged =
    JSON.stringify(communicationPreferences) !== JSON.stringify(existingPreferences);
  const evidence = preferenceChanged
    ? consentEvents(
        user.uid,
        communicationPreferences,
        parsed.data.consentMethod ?? "other",
      )
    : [];
  const update = {
    ...(parsed.data.name !== undefined ? { name } : {}),
    ...(parsed.data.phone !== undefined ? { phone } : {}),
    ...(parsed.data.email !== undefined ? { email: parsed.data.email || null } : {}),
    ...(parsed.data.notes !== undefined ? { notes: parsed.data.notes } : {}),
    ...(parsed.data.communicationPreferences
      ? { communicationPreferences }
      : {}),
    ...(evidence.length ? { consentEvidence: FieldValue.arrayUnion(...evidence) } : {}),
    ...(parsed.data.name !== undefined || parsed.data.phone !== undefined
      ? {
          nameNormalized,
          phoneNormalized,
          searchTerms: customerSearchTerms(name, phone),
        }
      : {}),
    updatedAt: FieldValue.serverTimestamp(),
  };
  await adminDb.runTransaction(async (transaction) => {
    const current = await transaction.get(customer);
    if (!current.exists || current.get("isArchived") === true || current.get("archivedAt") !== undefined) {
      throw new Error("Customer not found.");
    }
    const oldEmail = typeof current.get("email") === "string"
      ? normalizeCustomerEmail(current.get("email") as string)
      : null;
    const newEmail = parsed.data.email !== undefined && parsed.data.email
      ? normalizeCustomerEmail(parsed.data.email)
      : parsed.data.email === "" ? null : oldEmail;
    const oldIndex = oldEmail
      ? adminDb.doc(`tenants/${tenantId}/customerEmailIndex/${customerEmailIndexKey(oldEmail)}`)
      : null;
    const newIndex = newEmail
      ? adminDb.doc(`tenants/${tenantId}/customerEmailIndex/${customerEmailIndexKey(newEmail)}`)
      : null;
    const refs = [...new Set([oldIndex, newIndex].filter((ref): ref is FirebaseFirestore.DocumentReference => ref !== null))];
    const snapshots = await Promise.all(refs.map((ref) => transaction.get(ref)));
    const byPath = new Map(refs.map((ref, index) => [ref.path, snapshots[index]]));
    transaction.update(customer, update);
    if (oldIndex && oldEmail !== newEmail) {
      const oldSnapshot = byPath.get(oldIndex.path);
      if (oldSnapshot?.exists && oldSnapshot.get("customerId") === customerId) {
        transaction.delete(oldIndex);
      }
    }
    if (newIndex && newEmail !== oldEmail) {
      const newSnapshot = byPath.get(newIndex.path);
      transaction.set(newIndex, newSnapshot?.exists
        ? { status: "ambiguous", updatedAt: FieldValue.serverTimestamp() }
        : { status: "active", customerId, updatedAt: FieldValue.serverTimestamp() });
    }
  });

  return { possibleDuplicate };
}

export async function getCustomer(
  user: SessionUser,
  tenantId: string,
  customerId: string,
) {
  await requireWorkspaceMember(user, tenantId);
  const snapshot = await adminDb.doc(`tenants/${tenantId}/customers/${customerId}`).get();
  if (!snapshot.exists || snapshot.get("isArchived") === true || snapshot.get("archivedAt") !== undefined) {
    return null;
  }
  return toCustomerRecord(snapshot.id, snapshot.data() ?? {});
}

export async function getCustomerAppointmentHistory(
  user: SessionUser,
  tenantId: string,
  customerId: string,
) {
  const membership = await requireWorkspaceProfessional(user, tenantId);
  const customer = await getCustomer(user, tenantId, customerId);
  if (!customer) return null;

  let query = adminDb
    .collection(`tenants/${tenantId}/appointments`)
    .where("customerId", "==", customerId)
    .orderBy("startAtUtc", "desc")
    .limit(50);
  if (membership.role === "staff") {
    query = query.where("professionalId", "==", membership.professionalId);
  }
  const appointments = await query.get();

  return appointments.docs.map((appointment) => {
    const data = appointment.data();
    return {
      id: appointment.id,
      status: typeof data.status === "string" ? data.status : "Scheduled",
      startAtUtc:
        data.startAtUtc instanceof Date
          ? data.startAtUtc
          : typeof data.startAtUtc?.toDate === "function"
            ? data.startAtUtc.toDate()
            : null,
      serviceName:
        typeof data.serviceSnapshot?.name === "string"
          ? data.serviceSnapshot.name
          : "Appointment",
      serviceIds: Array.isArray(data.serviceIds)
        ? data.serviceIds.filter((id: unknown): id is string => typeof id === "string")
        : typeof data.serviceId === "string" ? [data.serviceId] : [],
      professionalId: typeof data.professionalId === "string" ? data.professionalId : null,
    };
  });
}

export async function archiveCustomer(
  user: SessionUser,
  tenantId: string,
  customerId: string,
) {
  await requireWorkspaceMember(user, tenantId);
  const customer = adminDb.doc(`tenants/${tenantId}/customers/${customerId}`);
  const snapshot = await customer.get();
  if (!snapshot.exists || snapshot.get("isArchived") === true || snapshot.get("archivedAt") !== undefined) {
    return false;
  }

  await adminDb.runTransaction(async (transaction) => {
    const current = await transaction.get(customer);
    if (!current.exists || current.get("isArchived") === true || current.get("archivedAt") !== undefined) return;
    const email = typeof current.get("email") === "string" ? normalizeCustomerEmail(current.get("email") as string) : null;
    const index = email
      ? adminDb.doc(`tenants/${tenantId}/customerEmailIndex/${customerEmailIndexKey(email)}`)
      : null;
    const indexSnapshot = index ? await transaction.get(index) : null;
    transaction.update(customer, {
      archivedAt: FieldValue.serverTimestamp(),
      isArchived: true,
      archivedBy: user.uid,
      updatedAt: FieldValue.serverTimestamp(),
    });
    if (index && indexSnapshot?.exists && indexSnapshot.get("customerId") === customerId) {
      transaction.delete(index);
    }
  });
  return true;
}
