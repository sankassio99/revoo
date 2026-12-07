import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";

const authEmulatorHost = process.env.FIREBASE_AUTH_EMULATOR_HOST ?? "127.0.0.1:9099";
const firestoreEmulatorHost = process.env.FIRESTORE_EMULATOR_HOST ?? "127.0.0.1:8080";
const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY ?? "demo-api-key";

async function createWorkspace(page: Page) {
  const ownerEmail = `public-booking-owner-${randomUUID()}@example.test`;
  const password = `Revoo-${randomUUID()}!`;
  const authUrl = `http://${authEmulatorHost}/identitytoolkit.googleapis.com/v1`;
  const signUpResponse = await page.request.post(`${authUrl}/accounts:signUp?key=${apiKey}`, {
    data: { email: ownerEmail, password, returnSecureToken: true },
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
    data: { name: "Public Booking Test Studio", currency: "GBP", timeZone: "UTC" },
  });
  expect(workspaceResponse.ok()).toBeTruthy();
  const { tenantId } = await workspaceResponse.json() as { tenantId: string };
  const settings = await page.request.put(`/api/workspaces/${tenantId}/settings`, {
    data: {
      name: "Public Booking Test Studio",
      currency: "GBP",
      timeZone: "UTC",
      contact: { email: "", phone: "", address: "" },
      operatingHours: Object.fromEntries(["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"].map((day) => [day, { closed: false, open: "09:00", close: "17:00" }])),
      reminderSettings: { enabled: false, intervalsMinutes: [] },
      reactivationIntervalDays: 90,
    },
  });
  expect(settings.ok()).toBeTruthy();
  const serviceResponse = await page.request.post(`/api/workspaces/${tenantId}/catalog`, {
    data: { kind: "service", value: { name: "Consultation", durationMinutes: 30, priceMinorUnits: 5000 } },
  });
  expect(serviceResponse.ok()).toBeTruthy();
  const { id: serviceId } = await serviceResponse.json() as { id: string };
  const longServiceResponse = await page.request.post(`/api/workspaces/${tenantId}/catalog`, {
    data: { kind: "service", value: { name: "Long service", durationMinutes: 60, priceMinorUnits: 9000 } },
  });
  expect(longServiceResponse.ok()).toBeTruthy();
  const { id: longServiceId } = await longServiceResponse.json() as { id: string };
  const professionalResponse = await page.request.post(`/api/workspaces/${tenantId}/catalog`, {
    data: { kind: "professional", value: { name: "Alex", serviceIds: [serviceId, longServiceId] } },
  });
  expect(professionalResponse.ok()).toBeTruthy();
  const { id: professionalId } = await professionalResponse.json() as { id: string };
  return { tenantId, ownerEmail, serviceId, longServiceId, professionalId };
}

async function chooseBooking(page: Page, tenantId: string, timeValue = "09:00", serviceName = "Consultation") {
  await page.goto(`/book/${tenantId}`);
  await page.getByRole("button", { name: /^Alex/ }).click();
  await page.getByRole("button", { name: /^Continue/ }).click();
  await page.getByRole("button", { name: "Tomorrow", exact: true }).click();
  await page.getByRole("button", { name: /^Continue/ }).click();
  const time = page.getByRole("button", { name: timeValue, exact: true });
  await expect(time).toBeVisible({ timeout: 15_000 });
  await time.click();
  await page.getByRole("button", { name: /^Continue/ }).click();
  await page.getByRole("button", { name: new RegExp(`^${serviceName}`) }).click();
  await page.getByRole("button", { name: /^Continue/ }).click();
}

test.beforeEach(async ({ page }) => {
  try {
    await page.request.get(`http://${authEmulatorHost}`);
    await page.request.get(`http://${firestoreEmulatorHost}`);
  } catch {
    test.skip(true, "Start the Firebase Auth and Firestore emulators before public booking browser tests.");
  }
});

test("books an existing client found by email and shows matching confirmation details", async ({ page }) => {
  const fixture = await createWorkspace(page);
  const customerResponse = await page.request.post(`/api/workspaces/${fixture.tenantId}/customers`, {
    data: { name: "Owner Client", phone: "5551234567", email: fixture.ownerEmail },
  });
  expect(customerResponse.ok()).toBeTruthy();

  await chooseBooking(page, fixture.tenantId);
  await page.getByLabel("Email address").fill(fixture.ownerEmail);
  await page.getByRole("button", { name: "Continue with email" }).click();
  await expect(page.getByText("Owner Client", { exact: true })).toBeVisible({ timeout: 15_000 });
  await page.getByRole("button", { name: /^Continue/ }).click();
  await expect(page.getByRole("heading", { name: "Is everything right?" })).toBeVisible();
  await page.getByRole("button", { name: "Edit Service" }).click();
  await expect(page.getByRole("heading", { name: "What will you do?" })).toBeVisible();
  await page.getByRole("button", { name: /^Continue/ }).click();
  await expect(page.getByText("Owner Client", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: /^Continue/ }).click();
  await page.getByRole("button", { name: "Confirm appointment" }).click();
  await expect(page.getByRole("heading", { name: "Your appointment is booked" })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText("Consultation")).toBeVisible();
  await expect(page.getByText("Alex")).toBeVisible();
});

test("registers a new client after an email lookup and keeps the booking choices", async ({ page }) => {
  const fixture = await createWorkspace(page);
  await page.request.delete("/api/session");
  await chooseBooking(page, fixture.tenantId);
  await page.getByLabel("Email address").fill(`new-client-${randomUUID()}@example.test`);
  await page.getByRole("button", { name: "Continue with email" }).click();
  await expect(page.getByText(/We couldn’t find a client profile/)).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText(/Consultation/)).toBeVisible();
  await page.getByLabel("Name").fill("New Client");
  await page.getByRole("button", { name: "Save and continue" }).click();
  await page.getByRole("button", { name: /^Continue/ }).click();
  await page.getByRole("button", { name: "Confirm appointment" }).click();
  await expect(page.getByRole("heading", { name: "Your appointment is booked" })).toBeVisible({ timeout: 15_000 });
});

test("returns to time selection when the chosen slot becomes stale", async ({ page }) => {
  const fixture = await createWorkspace(page);
  await page.request.post(`/api/workspaces/${fixture.tenantId}/customers`, {
    data: { name: "Owner Client", phone: "5551234567", email: fixture.ownerEmail },
  });
  await chooseBooking(page, fixture.tenantId);
  await page.getByRole("button", { name: "Continue to confirmation" }).click();
  await page.route(`**/api/public/workspaces/${fixture.tenantId}/appointments`, async (route) => {
    await route.fulfill({ status: 409, contentType: "application/json", body: JSON.stringify({ error: "That time is no longer available." }) });
  });
  await page.getByRole("button", { name: "Confirm appointment" }).click();
  await expect(page.getByText(/That time was just taken/)).toBeVisible();
  await expect(page.getByRole("heading", { name: "What time?" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Edit Professional" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Edit Date" })).toBeVisible();
});

test("preserves selected services when navigating back from client details", async ({ page }) => {
  const fixture = await createWorkspace(page);
  await chooseBooking(page, fixture.tenantId);

  await page.getByRole("button", { name: "Go back" }).click();
  await expect(page.getByRole("heading", { name: "What will you do?" })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Consultation/ })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: /^Continue/ }).click();
  await expect(page.getByLabel("Email address")).toBeVisible();
});

test("rechecks a provisional time after a longer service is selected", async ({ page }) => {
  const fixture = await createWorkspace(page);
  await chooseBooking(page, fixture.tenantId, "16:30", "Long service");

  await expect(page.getByRole("heading", { name: "What time?" })).toBeVisible();
  await expect(page.getByText(/These services do not fit at the selected time/)).toBeVisible();
  await expect(page.getByRole("button", { name: "16:00", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "16:00", exact: true }).click();
  await page.getByRole("button", { name: /^Continue/ }).click();
  await expect(page.getByRole("heading", { name: "What will you do?" })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Long service/ })).toHaveAttribute("aria-pressed", "true");
});

test("loads public availability only through the workspace-scoped public endpoint", async ({ page }) => {
  const fixture = await createWorkspace(page);
  const availabilityPaths: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/availability?")) availabilityPaths.push(new URL(request.url()).pathname);
  });
  await chooseBooking(page, fixture.tenantId);

  expect(availabilityPaths.length).toBeGreaterThan(0);
  expect(availabilityPaths.every((path) => path === `/api/public/workspaces/${fixture.tenantId}/availability`)).toBeTruthy();
});

test("shows the requested public step order on a narrow viewport", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  const fixture = await createWorkspace(page);
  await page.goto(`/book/${fixture.tenantId}`);

  const steps = page.getByRole("navigation", { name: "Appointment steps" }).getByRole("listitem");
  await expect(steps.nth(0)).toContainText("Professional");
  await expect(steps.nth(1)).toContainText("Date");
  await expect(steps.nth(2)).toContainText("Time");
  await expect(steps.nth(3)).toContainText("Service");
  await expect(steps.nth(4)).toContainText("Client");
  await expect(steps.nth(5)).toContainText("Confirm");
  await expect(page.getByRole("button", { name: /^Alex/ })).toBeVisible();
  await chooseBooking(page, fixture.tenantId);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
});
