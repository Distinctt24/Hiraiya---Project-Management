import { describe, expect, it } from "vitest";
import { dedupeNotificationRecipients } from "@/lib/utils/notifications";
import { createCommentSchema, markNotificationReadSchema } from "@/lib/validations/collaboration";
import { createUserSchema, updateUserAccountSchema } from "@/lib/validations/team";

describe("Team, Comment & Notification Validation + Deduplication", () => {
  const uuid1 = "11111111-1111-4111-8111-111111111101";
  const uuid2 = "11111111-1111-4111-8111-111111111102";
  const uuid3 = "11111111-1111-4111-8111-111111111103";

  it("validates admin user provisioning and rejects weak passwords or invalid roles", () => {
    expect(
      createUserSchema.safeParse({
        email: "new.hire@hiraiya.com",
        full_name: "New Hire",
        password: "StrongPassword!2026",
        role: "member",
        department: "engineering",
        job_title: "Backend Engineer",
      }).success
    ).toBe(true);

    expect(
      createUserSchema.safeParse({
        email: "weak@hiraiya.com",
        full_name: "Weak Pass",
        password: "short",
        role: "member",
        department: "engineering",
      }).success
    ).toBe(false);

    expect(
      updateUserAccountSchema.safeParse({
        user_id: uuid1,
        role: "superadmin",
        department: "management",
        is_active: true,
      }).success
    ).toBe(false);
  });

  it("validates non-empty task comments and notification read payloads", () => {
    expect(createCommentSchema.safeParse({ task_id: uuid1, body: "   " }).success).toBe(false);
    expect(
      createCommentSchema.safeParse({ task_id: uuid1, body: "Ready for QA review." }).success
    ).toBe(true);
    expect(
      markNotificationReadSchema.safeParse({ notification_id: uuid1, is_read: true }).success
    ).toBe(true);
  });

  it("deduplicates notification recipients and excludes self-notifications", () => {
    const recipients = dedupeNotificationRecipients(
      [uuid1, uuid2, uuid2, null, undefined, uuid3, uuid1],
      uuid1
    );
    expect(recipients).toEqual([uuid2, uuid3]);
  });
});
