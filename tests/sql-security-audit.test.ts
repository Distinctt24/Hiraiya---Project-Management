import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const MIGRATIONS_DIR = path.resolve(__dirname, "../supabase/migrations");

function readMigration(filename: string): string {
  return fs.readFileSync(path.join(MIGRATIONS_DIR, filename), "utf-8");
}

describe("Supabase SQL Security & RLS Static Audit", () => {
  const schemaSql = readMigration("202612150001_initial_schema.sql");
  const triggersSql = readMigration("202612150002_triggers_and_functions.sql");
  const rlsSql = readMigration("202612150003_rls_policies.sql");
  const allSql = `${schemaSql}\n${triggersSql}\n${rlsSql}`;

  const EXPOSED_TABLES = [
    "profiles",
    "projects",
    "project_members",
    "milestones",
    "tasks",
    "activity_logs",
    "task_comments",
    "notifications",
  ];

  it("enables Row Level Security on every exposed public table", () => {
    for (const table of EXPOSED_TABLES) {
      expect(rlsSql).toContain(`ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY;`);
    }
  });

  it("revokes anon access and keeps helper functions inside non-exposed private schema", () => {
    expect(schemaSql).toContain("CREATE SCHEMA IF NOT EXISTS private;");
    expect(schemaSql).toContain("REVOKE ALL ON SCHEMA private FROM PUBLIC;");
    expect(schemaSql).toContain("REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;");
    expect(rlsSql).toContain("REVOKE ALL ON ALL FUNCTIONS IN SCHEMA private FROM PUBLIC;");
  });

  it("never uses deprecated auth.role() in RLS policies", () => {
    expect(allSql).not.toMatch(/auth\.role\s*\(\s*\)/i);
  });

  it("never reads user-editable raw_user_meta_data for role assignment", () => {
    expect(triggersSql).not.toMatch(/raw_user_meta_data\s*->>\s*'role'/i);
    expect(triggersSql).toContain("raw_app_meta_data ->> 'role'");
  });

  it("keeps activity_logs append-only with no UPDATE or DELETE grants or policies", () => {
    expect(schemaSql).toContain("GRANT SELECT, INSERT ON public.activity_logs TO authenticated;");
    expect(rlsSql).not.toMatch(/ON public\.activity_logs\s+FOR UPDATE/i);
    expect(rlsSql).not.toMatch(/ON public\.activity_logs\s+FOR DELETE/i);
  });

  it("includes both USING and WITH CHECK on every UPDATE policy", () => {
    const updatePolicyBlocks = rlsSql.match(/CREATE POLICY[\s\S]*?FOR UPDATE[\s\S]*?;/g) ?? [];
    expect(updatePolicyBlocks.length).toBeGreaterThan(0);
    for (const block of updatePolicyBlocks) {
      expect(block).toContain("USING (");
      expect(block).toContain("WITH CHECK (");
    }
  });

  it("includes defense-in-depth privilege escalation triggers on profiles and tasks", () => {
    expect(triggersSql).toContain("CREATE TRIGGER trg_profiles_guard_update");
    expect(triggersSql).toContain("CREATE TRIGGER trg_tasks_guard_member_update");
  });

  it("never imports server-only admin client in Client Components", () => {
    const adminPath = path.resolve(__dirname, "../src/lib/supabase/admin.ts");
    const adminContent = fs.readFileSync(adminPath, "utf-8");
    expect(adminContent).toContain('import "server-only"');
    expect(adminContent).not.toContain("NEXT_PUBLIC_SUPABASE_SECRET_KEY");
    expect(adminContent).not.toContain("NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY");
  });
});
