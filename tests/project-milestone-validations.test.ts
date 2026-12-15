import { describe, expect, it } from "vitest";
import { createMilestoneSchema, updateMilestoneSchema } from "@/lib/validations/milestone";
import { assignMemberSchema, createProjectSchema } from "@/lib/validations/project";

describe("Project & Milestone Validation Schemas", () => {
  it("accepts valid project registration input and normalizes uppercase code", () => {
    const parsed = createProjectSchema.safeParse({
      code: "hir-004",
      name: "Operations Analytics Portal",
      description: "Internal tracking portal",
      objectives: "Centralize delivery reporting",
      service_line: "business_software",
      status: "ongoing",
      start_date: "2026-12-20",
      target_end_date: "2027-01-30",
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.code).toBe("HIR-004");
      expect(parsed.data.start_date).toBe("2026-12-20");
    }
  });

  it("rejects project when target_end_date precedes start_date or code is invalid", () => {
    const badDates = createProjectSchema.safeParse({
      code: "HIR-005",
      name: "Invalid Timeline Project",
      service_line: "digital_foundations",
      status: "pending",
      start_date: "2027-02-01",
      target_end_date: "2027-01-15",
    });
    expect(badDates.success).toBe(false);

    const badCode = createProjectSchema.safeParse({
      code: "bad code!",
      name: "Invalid Code Project",
      service_line: "digital_foundations",
      status: "pending",
    });
    expect(badCode.success).toBe(false);
  });

  it("validates milestone creation, update, and member assignment UUIDs", () => {
    const validUuid = "22222222-2222-4222-8222-222222222201";
    const msCreate = createMilestoneSchema.safeParse({
      project_id: validUuid,
      title: "Phase 1: Discovery",
      due_date: "2027-01-10",
      sort_order: "2",
    });
    expect(msCreate.success).toBe(true);
    if (msCreate.success) {
      expect(msCreate.data.sort_order).toBe(2);
    }

    const msBadOrder = updateMilestoneSchema.safeParse({
      milestone_id: validUuid,
      project_id: validUuid,
      title: "Phase 1",
      status: "in_progress",
      sort_order: -1,
    });
    expect(msBadOrder.success).toBe(false);

    const badMember = assignMemberSchema.safeParse({
      project_id: validUuid,
      user_id: "not-a-uuid",
      is_lead: false,
    });
    expect(badMember.success).toBe(false);
  });
});
