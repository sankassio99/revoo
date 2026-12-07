import { describe, expect, it } from "vitest";
import { getWhatsAppShareUrl } from "@/features/workspaces/invitation-sharing";

describe("invitation sharing", () => {
  it("creates a WhatsApp compose URL with the invitation link prefilled", () => {
    const invitationUrl = "https://revoo.example/accept-invitation?token=one-time";
    const shareUrl = new URL(getWhatsAppShareUrl(invitationUrl, "Accept your invite"));

    expect(shareUrl.origin + shareUrl.pathname).toBe("https://wa.me/");
    expect(shareUrl.searchParams.get("text")).toBe(
      `Accept your invite\n${invitationUrl}`,
    );
  });
});
