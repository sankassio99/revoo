import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";

const authEmulatorHost = process.env.FIREBASE_AUTH_EMULATOR_HOST ?? "127.0.0.1:9099";
const firestoreEmulatorHost = process.env.FIRESTORE_EMULATOR_HOST ?? "127.0.0.1:8080";
const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY ?? "demo-api-key";

async function createBookingWorkspace(page: Page) {
  const email = `appointment-flow-${randomUUID()}@example.test`;
  const password = `Revoo-${randomUUID()}!`;
  const authUrl = `http://${authEmulatorHost}/identitytoolkit.googleapis.com/v1`;
  const signUpResponse = await page.request.post(`${authUrl}/accounts:signUp?key=${apiKey}`, {
    data: { email, password, returnSecureToken: true },
  });
  expect(signUpResponse.ok()).toBeTruthy();
  const signUp = await signUpResponse.json() as { idToken: string };
  const verifyResponse = await page.request.post(`${authUrl}/accounts:update?key=${apiKey}`, {
    data: { idToken: signUp.idToken, emailVerified: true, returnSecureToken: true },
  });
  expect(verifyResponse.ok()).toBeTruthy();
  const verified = await verifyResponse.json() as { idToken: string };
  expect((await page.request.post("/api/session", { data: { idToken: verified.idToken } })).ok()).toBeTruthy();

  const workspaceResponse = await page.request.post("/api/workspaces", {
    data: { name: "Appointment Flow Studio", currency: "EUR", timeZone: "UTC" },
  });
  expect(workspaceResponse.ok()).toBeTruthy();
  const { tenantId } = await workspaceResponse.json() as { tenantId: string };
  const settingsResponse = await page.request.put(`/api/workspaces/${tenantId}/settings`, {
    data: {
      name: "Appointment Flow Studio",
      currency: "EUR",
      timeZone: "UTC",
      contact: { email: "", phone: "", address: "" },
      operatingHours: Object.fromEntries(
        ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"]
          .map((day) => [day, { closed: false, open: "09:00", close: "17:00" }]),
      ),
      reminderSettings: { enabled: false, intervalsMinutes: [] },
      reactivationIntervalDays: 90,
    },
  });
  expect(settingsResponse.ok()).toBeTruthy();

  const serviceResponse = await page.request.post(`/api/workspaces/${tenantId}/catalog`, {
    data: { kind: "service", value: { name: "Consultation", durationMinutes: 30, priceMinorUnits: 5000 } },
  });
  expect(serviceResponse.ok()).toBeTruthy();
  const { id: serviceId } = await serviceResponse.json() as { id: string };
  const professionalResponse = await page.request.post(`/api/workspaces/${tenantId}/catalog`, {
    data: { kind: "professional", value: { name: "Alex", serviceIds: [serviceId] } },
  });
  expect(professionalResponse.ok()).toBeTruthy();
  const { id: professionalId } = await professionalResponse.json() as { id: string };
  return { tenantId, serviceId, professionalId };
}

test.beforeEach(async ({ page }) => {
  try {
    await page.request.get(`http://${authEmulatorHost}`);
    await page.request.get(`http://${firestoreEmulatorHost}`);
  } catch {
    test.skip(true, "Start the Firebase Auth and Firestore emulators before appointment-flow browser tests.");
  }
});

test("books a name-only client through the owner professional-first flow and recovers from a stale slot on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const { tenantId } = await createBookingWorkspace(page);
  const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
  await page.goto(`/workspace/appointments?date=${tomorrow}&new=1&start=${tomorrow}T09:00`);

  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Principal" })).toBeHidden();
  await expect(page.getByRole("navigation", { name: "Appointment steps" }).getByRole("listitem")).toHaveCount(6);
  await expect(page.getByRole("heading", { name: "Who would you like to see?" })).toBeVisible();
  const initialProfessional = page.getByRole("button", { name: /Alex/ }).first();
  await expect(initialProfessional).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Continue · Alex", exact: true }).click();
  await expect(page.getByRole("heading", { name: "What day?" })).toBeVisible();
  await page.getByRole("button", { name: /^Continue ·/ }).click();
  await expect(page.getByRole("heading", { name: "What time?" })).toBeVisible();
  await expect(page.getByRole("button", { name: "09:00", exact: true })).toHaveAttribute("aria-pressed", "true");

  await page.getByRole("button", { name: "09:00", exact: true }).click();
  await page.getByRole("button", { name: /^Continue · 09:00$/ }).click();

  await page.getByPlaceholder("Search name or phone").fill("New Flow Client");
  await page.getByRole("button", { name: /Create new client/ }).click();
  await page.getByRole("button", { name: "Continue · New Flow Client" }).click();

  await page.getByRole("button", { name: /Consultation/ }).click();
  await page.getByRole("button", { name: /^Continue · 30 min/ }).click();
  await expect(page.getByRole("switch", { name: "Send reminder to client" })).toBeChecked();
  await expect(page.getByRole("heading", { name: "Is everything right?" })).toBeVisible();
  await page.getByRole("button", { name: "Edit Service" }).click();
  await expect(page.getByRole("heading", { name: "What service?" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Consultation/ })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: /^Continue · 30 min/ }).click();
  await expect(page.getByRole("heading", { name: "Is everything right?" })).toBeVisible();

  let firstAttempt = true;
  await page.route(`**/api/workspaces/${tenantId}/appointments`, async (route) => {
    if (firstAttempt && route.request().method() === "POST") {
      firstAttempt = false;
      await route.fulfill({
        status: 409,
        contentType: "application/json",
        body: JSON.stringify({ error: "That time is no longer available." }),
      });
      return;
    }
    await route.continue();
  });

  await page.getByRole("button", { name: "Confirm appointment" }).click();
  await expect(page.getByText("This time is no longer available. Choose another free time.")).toBeVisible();
  await expect(page.getByRole("button", { name: /New Flow Client/ })).toBeVisible();
  await page.getByRole("button", { name: "09:30", exact: true }).click();
  await page.getByRole("button", { name: "Continue · 09:30" }).click();
  await expect(page.getByRole("heading", { name: "Is everything right?" })).toBeVisible();
  await expect(page.getByText("Consultation", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Confirm appointment" }).click();
  await expect(page.getByRole("heading", { name: "Appointment confirmed" })).toBeVisible({ timeout: 15_000 });
  await page.getByLabel("Phone number").fill("+351 912 345 678");
  await page.getByRole("button", { name: "Save phone number" }).click();
  await expect(page.getByText("Phone number saved.")).toBeVisible();
  await page.getByRole("button", { name: "Back to calendar" }).click();
  await expect(page.getByRole("link", { name: "New Flow Client" })).toBeVisible();
});

test("staff see and update only their professional's appointments while owners see all", async ({
  page,
  browser,
}) => {
  const { tenantId, serviceId, professionalId } = await createBookingWorkspace(page);
  const colleagueResponse = await page.request.post(`/api/workspaces/${tenantId}/catalog`, {
    data: {
      kind: "professional",
      value: { name: "Jordan", serviceIds: [serviceId] },
    },
  });
  expect(colleagueResponse.ok()).toBeTruthy();
  const { id: colleagueId } = await colleagueResponse.json() as { id: string };

  const ownerClientResponse = await page.request.post(`/api/workspaces/${tenantId}/customers`, {
    data: { name: "Owner Scope Client" },
  });
  const colleagueClientResponse = await page.request.post(`/api/workspaces/${tenantId}/customers`, {
    data: { name: "Colleague Scope Client" },
  });
  expect(ownerClientResponse.status()).toBe(201);
  expect(colleagueClientResponse.status()).toBe(201);
  const { id: ownerClientId } = await ownerClientResponse.json() as { id: string };
  const { id: colleagueClientId } = await colleagueClientResponse.json() as { id: string };
  const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);

  const ownAppointmentResponse = await page.request.post(`/api/workspaces/${tenantId}/appointments`, {
    data: {
      customerId: ownerClientId,
      serviceIds: [serviceId],
      professionalId,
      localStart: `${tomorrow}T09:00`,
    },
  });
  const colleagueAppointmentResponse = await page.request.post(`/api/workspaces/${tenantId}/appointments`, {
    data: {
      customerId: colleagueClientId,
      serviceIds: [serviceId],
      professionalId: colleagueId,
      localStart: `${tomorrow}T09:00`,
    },
  });
  expect(ownAppointmentResponse.status()).toBe(201);
  expect(colleagueAppointmentResponse.status()).toBe(201);
  const { appointment: ownAppointment } = await ownAppointmentResponse.json() as {
    appointment: { id: string };
  };
  const { appointment: colleagueAppointment } = await colleagueAppointmentResponse.json() as {
    appointment: { id: string };
  };

  await page.goto(`/workspace/appointments?date=${tomorrow}&new=1`);
  await expect(page.getByRole("heading", { name: "Who would you like to see?" })).toBeVisible();
  await page.getByRole("button", { name: /Alex/ }).first().click();
  await page.getByRole("button", { name: "Continue · Alex", exact: true }).click();
  await expect(page.getByRole("heading", { name: "What day?" })).toBeVisible();
  await page.getByRole("button", { name: /^Continue ·/ }).click();
  await expect(page.getByRole("heading", { name: "What time?" })).toBeVisible();
  await expect(page.getByLabel("Professional").getByRole("option", { name: "Alex" })).toHaveCount(1);
  await expect(page.getByLabel("Professional").getByRole("option", { name: "Jordan" })).toHaveCount(1);

  const staffEmail = `staff-${randomUUID()}@example.test`;
  const password = `Revoo-${randomUUID()}!`;
  const authUrl = `http://${authEmulatorHost}/identitytoolkit.googleapis.com/v1`;
  const signUpResponse = await page.request.post(`${authUrl}/accounts:signUp?key=${apiKey}`, {
    data: { email: staffEmail, password, returnSecureToken: true },
  });
  expect(signUpResponse.ok()).toBeTruthy();
  const signUp = await signUpResponse.json() as { idToken: string };
  const verifyResponse = await page.request.post(`${authUrl}/accounts:update?key=${apiKey}`, {
    data: { idToken: signUp.idToken, emailVerified: true, returnSecureToken: true },
  });
  expect(verifyResponse.ok()).toBeTruthy();
  const verified = await verifyResponse.json() as { idToken: string; localId: string };

  const invitationResponse = await page.request.post(`/api/workspaces/${tenantId}/invitations`, {
    data: { email: staffEmail },
  });
  expect(invitationResponse.status()).toBe(201);
  const { token } = await invitationResponse.json() as { token: string };
  const staffContext = await browser.newContext({ baseURL: "http://127.0.0.1:3000" });
  try {
    const staffPage = await staffContext.newPage();
    const sessionResponse = await staffPage.request.post("/api/session", {
      data: { idToken: verified.idToken },
    });
    expect(sessionResponse.ok()).toBeTruthy();
    const acceptResponse = await staffPage.request.post(
      `/api/workspaces/${tenantId}/invitations/accept`,
      { data: { token } },
    );
    expect(acceptResponse.ok()).toBeTruthy();
    const assignmentResponse = await page.request.patch(`/api/workspaces/${tenantId}/members`, {
      data: { userId: verified.localId, professionalId },
    });
    expect(assignmentResponse.ok()).toBeTruthy();

    await page.goto(`/workspace/appointments?date=${tomorrow}`);
    await expect(page.getByText("Owner Scope Client", { exact: true })).toBeVisible();
    await expect(page.getByText("Colleague Scope Client", { exact: true })).toBeVisible();

    await staffPage.goto(`/workspace/appointments?date=${tomorrow}`);
    await expect(staffPage.getByText("Owner Scope Client", { exact: true })).toBeVisible();
    await expect(staffPage.getByText("Colleague Scope Client", { exact: true })).toHaveCount(0);

    await staffPage.goto(`/workspace/appointments?date=${tomorrow}&new=1`);
    await staffPage.getByRole("button", { name: /^Continue ·/ }).click();
    await expect(
      staffPage.getByRole("group", { name: "Assigned professional" }),
    ).toContainText("Alex");
    await expect(staffPage.getByLabel("Professional")).toHaveCount(0);

    const forbiddenUpdate = await staffPage.request.patch(
      `/api/workspaces/${tenantId}/appointments`,
      {
        data: {
          action: "status",
          appointmentId: colleagueAppointment.id,
          status: "Cancelled",
        },
      },
    );
    expect(forbiddenUpdate.status()).toBe(403);
    expect(ownAppointment.id).not.toBe(colleagueAppointment.id);
  } finally {
    await staffContext.close();
  }
});
