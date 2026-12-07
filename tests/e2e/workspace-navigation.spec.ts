import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";

const authEmulatorHost =
  process.env.FIREBASE_AUTH_EMULATOR_HOST ?? "127.0.0.1:9099";
const firestoreEmulatorHost =
  process.env.FIRESTORE_EMULATOR_HOST ?? "127.0.0.1:8080";
const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY ?? "demo-api-key";
let tenantId = "";

test.beforeEach(async ({ page }) => {
  try {
    await page.request.get(`http://${authEmulatorHost}`);
    await page.request.get(`http://${firestoreEmulatorHost}`);
  } catch {
    test.skip(
      true,
      "Start the Firebase Auth and Firestore emulators before running workspace navigation browser tests.",
    );
  }

  const email = `navigation-${randomUUID()}@example.test`;
  const password = `Revoo-${randomUUID()}!`;
  const authUrl = `http://${authEmulatorHost}/identitytoolkit.googleapis.com/v1`;
  const signUpResponse = await page.request.post(
    `${authUrl}/accounts:signUp?key=${apiKey}`,
    {
      data: { email, password, returnSecureToken: true },
    },
  );
  expect(signUpResponse.ok()).toBeTruthy();
  const signUp = (await signUpResponse.json()) as { idToken: string };

  const verifyResponse = await page.request.post(
    `${authUrl}/accounts:update?key=${apiKey}`,
    {
      data: {
        idToken: signUp.idToken,
        emailVerified: true,
        returnSecureToken: true,
      },
    },
  );
  expect(verifyResponse.ok()).toBeTruthy();
  const verified = (await verifyResponse.json()) as { idToken: string };

  const sessionResponse = await page.request.post("/api/session", {
    data: { idToken: verified.idToken },
  });
  expect(sessionResponse.ok()).toBeTruthy();

  const workspaceResponse = await page.request.post("/api/workspaces", {
    data: { name: "Navigation Test Studio", currency: "EUR", timeZone: "UTC" },
  });
  expect(workspaceResponse.status()).toBe(201);
  const workspace = (await workspaceResponse.json()) as { tenantId: string };
  tenantId = workspace.tenantId;
});

test("navigates to every primary workspace destination", async ({ page }) => {
  const destinations = [
    { label: "Overview", href: "/workspace" },
    { label: "Appointments", href: "/workspace/appointments" },
    { label: "Customers", href: "/workspace/customers" },
    { label: "Follow-up", href: "/workspace/follow-up" },
    { label: "Reports", href: "/workspace/reports" },
  ];

  await page.goto("/workspace");

  for (const destination of destinations) {
    const link = page.getByRole("link", { name: destination.label, exact: true });
    await link.click();
    await expect(page).toHaveURL(new RegExp(`${destination.href.replaceAll("/", "\\/")}$`));
    await expect(link).toHaveAttribute("aria-current", "page");
  }
});

test("opens Settings destinations from the expandable group", async ({ page }) => {
  await page.goto("/workspace/settings");

  const settingsToggle = page.getByRole("button", { name: "Settings", exact: true });
  await expect(settingsToggle).toHaveAttribute("aria-expanded", "true");

  for (const destination of [
    { label: "Settings overview", href: "/workspace/settings" },
    { label: "Business", href: "/workspace/settings/business" },
    { label: "Catalog", href: "/workspace/settings/catalog" },
    { label: "Team", href: "/workspace/settings/team" },
  ]) {
    const link = page.getByRole("link", { name: destination.label, exact: true });
    await link.click();
    await expect(page).toHaveURL(new RegExp(`${destination.href.replaceAll("/", "\\/")}$`));
    await expect(link).toHaveAttribute("aria-current", "page");
    await expect(settingsToggle).toHaveAttribute("aria-expanded", "true");
  }
});

test("shows all settings hub destinations on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/workspace/settings");

  const hub = page.getByRole("navigation", { name: "Settings destinations" });
  await expect(page.getByRole("heading", { name: "Settings", exact: true })).toBeVisible();
  await expect(page.getByText("Navigation Test Studio", { exact: true })).toBeVisible();

  for (const destination of [
    { label: "Your customers", href: "/workspace/customers" },
    { label: "Services", href: "/workspace/settings/catalog" },
    { label: "Professionals", href: "/workspace/settings/catalog" },
    { label: "Your business", href: "/workspace/settings/business" },
    { label: "Team", href: "/workspace/settings/team" },
  ]) {
    const link = hub.getByRole("link", { name: new RegExp(`^${destination.label}`) });
    await expect(link).toHaveAttribute("href", destination.href);
  }

  await expect(page.getByRole("link", { name: "Settings", exact: true })).toHaveAttribute(
    "aria-current",
    "page",
  );
});

test("staff without a professional assignment are guided back to their workspace", async ({
  page,
  browser,
}) => {
  await page.goto("/workspace/settings/business");
  await expect(page.getByLabel("Business name")).toBeEnabled();

  const staffEmail = `staff-${randomUUID()}@example.test`;
  const password = `Revoo-${randomUUID()}!`;
  const authUrl = `http://${authEmulatorHost}/identitytoolkit.googleapis.com/v1`;
  const signUpResponse = await page.request.post(
    `${authUrl}/accounts:signUp?key=${apiKey}`,
    {
      data: { email: staffEmail, password, returnSecureToken: true },
    },
  );
  expect(signUpResponse.ok()).toBeTruthy();
  const signUp = (await signUpResponse.json()) as { idToken: string };

  const verifyResponse = await page.request.post(
    `${authUrl}/accounts:update?key=${apiKey}`,
    {
      data: {
        idToken: signUp.idToken,
        emailVerified: true,
        returnSecureToken: true,
      },
    },
  );
  expect(verifyResponse.ok()).toBeTruthy();
  const verified = (await verifyResponse.json()) as { idToken: string };

  const invitationResponse = await page.request.post(
    `/api/workspaces/${tenantId}/invitations`,
    { data: { email: staffEmail } },
  );
  expect(invitationResponse.status()).toBe(201);
  const invitation = (await invitationResponse.json()) as { token: string };

  const staffContext = await browser.newContext({
    baseURL: "http://127.0.0.1:3000",
  });
  try {
    const staffPage = await staffContext.newPage();
    const sessionResponse = await staffPage.request.post("/api/session", {
      data: { idToken: verified.idToken },
    });
    expect(sessionResponse.ok()).toBeTruthy();

    const acceptResponse = await staffPage.request.post(
      `/api/workspaces/${tenantId}/invitations/accept`,
      { data: { token: invitation.token } },
    );
    expect(acceptResponse.ok()).toBeTruthy();

    await staffPage.goto("/workspace/settings/business");
    await expect(staffPage).toHaveURL(/\/workspace$/);
    await expect(
      staffPage.getByRole("heading", { name: "Professional assignment required" }),
    ).toBeVisible();
    await expect(staffPage.getByText(/Ask a workspace owner to assign an active professional/)).toBeVisible();
  } finally {
    await staffContext.close();
  }
});

test("uses the shared navigation on mobile and closes it after navigation", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/workspace");

  const toggle = page.getByRole("button", { name: "Toggle workspace navigation" });
  await toggle.click();

  const settingsToggle = page.getByRole("button", { name: "Settings", exact: true });
  await settingsToggle.focus();
  await page.keyboard.press("Space");
  await expect(settingsToggle).toHaveAttribute("aria-expanded", "true");

  const catalogLink = page.getByRole("link", { name: "Catalog", exact: true });
  await catalogLink.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/workspace\/settings\/catalog$/);
  await expect(page.getByRole("dialog")).toBeHidden();
});
