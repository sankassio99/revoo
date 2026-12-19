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

test("keeps only Overview and Appointments as primary workspace destinations", async ({ page }) => {
  const destinations = [
    { label: "Overview", href: "/workspace" },
    { label: "Appointments", href: "/workspace/appointments" },
  ];

  await page.goto("/workspace");

  for (const destination of destinations) {
    const link = page.getByRole("link", { name: destination.label, exact: true });
    await link.click();
    await expect(page).toHaveURL(new RegExp(`${destination.href.replaceAll("/", "\\/")}$`));
    await expect(link).toHaveAttribute("aria-current", "page");
  }
});

test("shows Settings as the third bottom navigation destination", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/workspace");

  const bottomNav = page.getByRole("navigation", { name: "Principal" });
  await expect(bottomNav.getByRole("link")).toHaveCount(4);
  await expect(bottomNav.getByRole("link", { name: "Settings" })).toHaveAttribute(
    "href",
    "/workspace/settings",
  );
  await expect(bottomNav.getByRole("link", { name: "Reports" })).toHaveAttribute(
    "href",
    "/workspace/reports",
  );
  await expect(bottomNav.getByRole("link", { name: "Customers" })).toHaveCount(0);
  await expect(bottomNav.getByRole("link", { name: "Follow-up" })).toHaveCount(0);
});

test("marks Reports active in the mobile bottom navigation and uses the workspace header", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/workspace/reports");

  const bottomNav = page.getByRole("navigation", { name: "Principal" });
  await expect(
    bottomNav.getByRole("link", { name: "Reports", exact: true }),
  ).toHaveAttribute("aria-current", "page");
  await expect(
    bottomNav.getByRole("link", { name: "Settings", exact: true }),
  ).not.toHaveAttribute("aria-current", "page");
  await expect(page.getByText("Your studio", { exact: true })).toBeVisible();
});

test("shows a day's revenue when its report chart bar is clicked", async ({ page }) => {
  await page.goto("/workspace/reports");

  const chart = page.getByRole("group", { name: /Revenue by day/ });
  const bar = chart.getByRole("button").first();
  const label = await bar.getAttribute("aria-label");
  const labelParts = /^Revenue on (.+): (.+)$/.exec(label ?? "");
  if (!labelParts) throw new Error("The daily bar must describe its date and revenue.");
  const [, dateLabel, amountLabel] = labelParts;

  await bar.click();

  const tooltip = page.getByRole("dialog");
  await expect(tooltip).toBeVisible();
  await expect(tooltip).toContainText(dateLabel);
  await expect(tooltip).toContainText(amountLabel);
});

test("opens Settings destinations from the expandable group", async ({ page }) => {
  await page.goto("/workspace/settings");

  const settingsToggle = page.getByRole("button", { name: "Settings", exact: true });
  await expect(settingsToggle).toHaveAttribute("aria-expanded", "true");

  for (const destination of [
    { label: "Settings overview", href: "/workspace/settings" },
    { label: "Reports", href: "/workspace/reports" },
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
    { label: "Reports", href: "/workspace/reports" },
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

    await staffPage.goto("/workspace/settings");
    await expect(staffPage.getByRole("heading", { name: "Settings", exact: true })).toBeVisible();
    const settingsMenu = staffPage.getByRole("button", { name: "Settings", exact: true });
    await expect(settingsMenu).toBeVisible();
    const settingsSubmenu = staffPage.getByRole("navigation", { name: "Settings pages" });
    await expect(settingsSubmenu.getByRole("link", { name: "Reports", exact: true })).toBeVisible();
    await expect(staffPage.getByRole("link", { name: "Business", exact: true })).toHaveCount(0);
    await expect(staffPage.getByRole("link", { name: "Team", exact: true })).toHaveCount(0);
    const settingsHub = staffPage.getByRole("navigation", { name: "Settings destinations" });
    await expect(settingsHub.getByRole("link", { name: /^Professionals/ })).toHaveCount(0);
    await expect(settingsHub.getByRole("link", { name: /^Your business/ })).toHaveCount(0);
    await expect(settingsHub.getByRole("link", { name: /^Team/ })).toHaveCount(0);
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

test("manages team invitations through dialogs on mobile and desktop", async ({ page }) => {
  const serviceResponse = await page.request.post(
    `/api/workspaces/${tenantId}/catalog`,
    {
      data: {
        kind: "service",
        value: { name: "Consultation", durationMinutes: 30, priceMinorUnits: 0 },
      },
    },
  );
  expect(serviceResponse.status()).toBe(201);
  const { id: serviceId } = (await serviceResponse.json()) as { id: string };

  const professionalResponse = await page.request.post(
    `/api/workspaces/${tenantId}/catalog`,
    {
      data: {
        kind: "professional",
        value: { name: "Avery", serviceIds: [serviceId] },
      },
    },
  );
  expect(professionalResponse.status()).toBe(201);

  for (const viewport of [
    { width: 390, height: 844 },
    { width: 1280, height: 900 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto("/workspace/settings/team");

    const createInviteButton = page.getByRole("button", {
      name: "Create Invite",
      exact: true,
    });
    const recentInvitationsButton = page.getByRole("button", {
      name: "Recent invitations",
      exact: true,
    });
    await expect(createInviteButton).toBeVisible();
    await expect(recentInvitationsButton).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Workspace members" }),
    ).toBeVisible();

    await recentInvitationsButton.click();
    let dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("heading", { name: "Recent invitations" })).toBeVisible();
    if (viewport.width === 390) {
      await expect(
        dialog.getByText("No invitations have been created for this workspace."),
      ).toBeVisible();
    }
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();

    await createInviteButton.click();
    dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("heading", { name: "Create Invite" })).toBeVisible();
    await dialog.getByLabel("Team member's email").fill(
      `invite-${viewport.width}-${randomUUID()}@example.test`,
    );
    const inviteEmail = await dialog.getByLabel("Team member's email").inputValue();
    await dialog.getByRole("button", { name: "Create invitation" }).click();

    const invitationLink = dialog.getByLabel("One-time invitation link");
    await expect(invitationLink).toHaveValue(/\/accept-invitation\?/);
    await expect(dialog.getByRole("button", { name: "Copy link" })).toBeVisible();
    await expect(dialog.getByText("Invitation created. Share this one-time link with the invited person.")).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();
    await recentInvitationsButton.click();
    dialog = page.getByRole("dialog");
    const invitationEntry = dialog.locator("li").filter({ hasText: inviteEmail });
    await expect(invitationEntry).toContainText(inviteEmail);
    await invitationEntry.getByRole("button", { name: "Revoke" }).click();
    await expect(invitationEntry).toContainText("Revoked");
    await expect(invitationEntry.getByRole("button", { name: "Revoke" })).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();
  }
});
