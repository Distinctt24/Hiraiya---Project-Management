import { describe, expect, it, vi } from "vitest";
import { canManageUsers } from "@/lib/auth/permissions";
import {
  provisionAuthUserWithProfileSync,
  type ProvisionUserAdminClient,
} from "@/lib/auth/provision-user";
import { createUserSchema } from "@/lib/validations/team";
import type { UserDepartment, UserRole } from "@/types/domain";

describe("Account Provisioning Role Synchronization & Rollback", () => {
  const ROLE_CASES: { role: UserRole; department: UserDepartment }[] = [
    { role: "admin", department: "management" },
    { role: "project_manager", department: "project_management" },
    { role: "team_leader", department: "engineering" },
    { role: "member", department: "design" },
  ];

  it("synchronizes and verifies profile role & department for all four implemented roles", async () => {
    for (const tc of ROLE_CASES) {
      const createdId = `user-${tc.role}`;
      const deleteUser = vi.fn().mockResolvedValue({ error: null });
      const syncProfile = vi.fn().mockResolvedValue({
        data: { id: createdId, role: tc.role, department: tc.department, is_active: true },
        error: null,
      });

      const client: ProvisionUserAdminClient = {
        auth: {
          admin: {
            createUser: vi.fn().mockResolvedValue({ data: { user: { id: createdId } }, error: null }),
            deleteUser,
          },
        },
        syncProfile,
      };

      const res = await provisionAuthUserWithProfileSync(client, {
        email: `${tc.role}@hiraiya.test`,
        password: "ValidPassword!2026",
        full_name: `Test ${tc.role}`,
        role: tc.role,
        department: tc.department,
        job_title: null,
      });

      expect(res.success).toBe(true);
      expect(res.userId).toBe(createdId);
      expect(syncProfile).toHaveBeenCalledWith(createdId, {
        full_name: `Test ${tc.role}`,
        role: tc.role,
        department: tc.department,
        team: null,
        job_title: null,
      });
      expect(deleteUser).not.toHaveBeenCalled();
    }
  });

  it("rolls back Auth user when profile synchronization fails with a database error", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const deleteUser = vi.fn().mockResolvedValue({ error: null });

    const client: ProvisionUserAdminClient = {
      auth: {
        admin: {
          createUser: vi.fn().mockResolvedValue({ data: { user: { id: "u-fail-1" } }, error: null }),
          deleteUser,
        },
      },
      syncProfile: vi.fn().mockResolvedValue({
        data: null,
        error: { message: "database connection interrupted" },
      }),
    };

    const res = await provisionAuthUserWithProfileSync(client, {
      email: "admin-fail@hiraiya.test",
      password: "ValidPassword!2026",
      full_name: "Fail Admin",
      role: "admin",
      department: "management",
      job_title: null,
    });

    expect(res.success).toBe(false);
    expect(res.rolledBack).toBe(true);
    expect(deleteUser).toHaveBeenCalledWith("u-fail-1");
    consoleSpy.mockRestore();
  });

  it("rolls back Auth user when profile row is missing or role/department mismatches", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const deleteMissing = vi.fn().mockResolvedValue({ error: null });
    const deleteMismatch = vi.fn().mockResolvedValue({ error: null });

    // Missing profile row
    const missingClient: ProvisionUserAdminClient = {
      auth: {
        admin: {
          createUser: vi.fn().mockResolvedValue({ data: { user: { id: "u-missing" } }, error: null }),
          deleteUser: deleteMissing,
        },
      },
      syncProfile: vi.fn().mockResolvedValue({ data: null, error: null }),
    };

    const missingRes = await provisionAuthUserWithProfileSync(missingClient, {
      email: "missing@hiraiya.test",
      password: "ValidPassword!2026",
      full_name: "Missing Profile",
      role: "project_manager",
      department: "project_management",
      job_title: null,
    });
    expect(missingRes.success).toBe(false);
    expect(deleteMissing).toHaveBeenCalledWith("u-missing");

    // Role mismatch (e.g., stuck as member instead of admin)
    const mismatchClient: ProvisionUserAdminClient = {
      auth: {
        admin: {
          createUser: vi.fn().mockResolvedValue({ data: { user: { id: "u-mismatch" } }, error: null }),
          deleteUser: deleteMismatch,
        },
      },
      syncProfile: vi.fn().mockResolvedValue({
        data: { id: "u-mismatch", role: "member", department: "general", is_active: true },
        error: null,
      }),
    };

    const mismatchRes = await provisionAuthUserWithProfileSync(mismatchClient, {
      email: "mismatch@hiraiya.test",
      password: "ValidPassword!2026",
      full_name: "Mismatch Admin",
      role: "admin",
      department: "management",
      job_title: null,
    });
    expect(mismatchRes.success).toBe(false);
    expect(deleteMismatch).toHaveBeenCalledWith("u-mismatch");
    consoleSpy.mockRestore();
  });

  it("handles duplicate emails cleanly without calling profile sync or rollback", async () => {
    const syncProfile = vi.fn();
    const deleteUser = vi.fn();

    const client: ProvisionUserAdminClient = {
      auth: {
        admin: {
          createUser: vi.fn().mockResolvedValue({
            data: { user: null },
            error: { message: "A user with this email address has already been registered" },
          }),
          deleteUser,
        },
      },
      syncProfile,
    };

    const res = await provisionAuthUserWithProfileSync(client, {
      email: "existing@hiraiya.test",
      password: "ValidPassword!2026",
      full_name: "Duplicate User",
      role: "team_leader",
      department: "engineering",
      job_title: null,
    });

    expect(res.success).toBe(false);
    expect(res.error).toContain("already exists");
    expect(syncProfile).not.toHaveBeenCalled();
    expect(deleteUser).not.toHaveBeenCalled();
  });

  it("blocks unauthorized provisioning attempts and invalid role submissions", () => {
    expect(canManageUsers({ id: "u-pm", role: "project_manager", is_active: true })).toBe(false);
    expect(canManageUsers({ id: "u-lead", role: "team_leader", is_active: true })).toBe(false);
    expect(canManageUsers({ id: "u-mem", role: "member", is_active: true })).toBe(false);
    expect(canManageUsers({ id: "u-admin", role: "admin", is_active: true })).toBe(true);

    expect(
      createUserSchema.safeParse({
        email: "badrole@hiraiya.test",
        full_name: "Invalid Role",
        password: "ValidPassword!2026",
        role: "super_admin",
        department: "management",
      }).success
    ).toBe(false);
  });
});
