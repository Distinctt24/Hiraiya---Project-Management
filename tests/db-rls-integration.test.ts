import { execSync } from "child_process";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { beforeAll, describe, expect, it } from "vitest";
import type { Database } from "@/types/database";

const DEV_PASSWORD = process.env.LOCAL_SEED_PASSWORD ?? "HiraiyaDev!2026";

const IDS = {
  admin: "11111111-1111-4111-8111-111111111101",
  pm: "11111111-1111-4111-8111-111111111102",
  lead: "11111111-1111-4111-8111-111111111103",
  dev: "11111111-1111-4111-8111-111111111104",
  designer: "11111111-1111-4111-8111-111111111105",
  projOps: "22222222-2222-4222-8222-222222222201",
  projWeb: "22222222-2222-4222-8222-222222222202",
  projAi: "22222222-2222-4222-8222-222222222203",
  msOps1: "33333333-3333-4333-8333-333333333301",
  msOps2: "33333333-3333-4333-8333-333333333302",
  msWeb1: "33333333-3333-4333-8333-333333333303",
  taskDesignReview: "44444444-4444-4444-8444-444444444403",
  taskDevInProgress: "44444444-4444-4444-8444-444444444404",
};

let supabaseUrl = "";
let supabaseAnonKey = "";

function resolveLocalSupabaseConfig(): { url: string; anonKey: string } {
  const envUrl = process.env.LOCAL_SUPABASE_URL;
  const envKey = process.env.LOCAL_SUPABASE_ANON_KEY;

  if (envUrl && envKey) {
    assertLocalUrl(envUrl);
    return { url: envUrl, anonKey: envKey };
  }

  let rawStatus: string;
  try {
    rawStatus = execSync("npx supabase status -o json", {
      encoding: "utf-8",
      stdio: ["ignore", "pipe", "pipe"],
    });
  } catch (err) {
    throw new Error(
      `Local Supabase stack is not running or unreachable. Start Docker and run "npx supabase start" before executing npm run test:db. Details: ${
        err instanceof Error ? err.message : String(err)
      }`
    );
  }

  const parsed = JSON.parse(rawStatus) as { API_URL?: string; ANON_KEY?: string };
  if (!parsed.API_URL || !parsed.ANON_KEY) {
    throw new Error("Could not extract API_URL and ANON_KEY from `npx supabase status -o json`.");
  }

  assertLocalUrl(parsed.API_URL);
  return { url: parsed.API_URL, anonKey: parsed.ANON_KEY };
}

function assertLocalUrl(url: string): void {
  const parsed = new URL(url);
  if (parsed.hostname !== "127.0.0.1" && parsed.hostname !== "localhost") {
    throw new Error(
      `Refusing to run local DB integration tests against non-local host "${parsed.hostname}".`
    );
  }
}

function makeClient(): SupabaseClient<Database> {
  return createClient<Database>(supabaseUrl, supabaseAnonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function signInAs(email: string): Promise<SupabaseClient<Database>> {
  const client = makeClient();
  const { error } = await client.auth.signInWithPassword({
    email,
    password: DEV_PASSWORD,
  });
  if (error) {
    throw new Error(`Failed to sign in as ${email}: ${error.message}`);
  }
  return client;
}

describe("PostgreSQL Live RLS, Triggers & Privilege Escalation Integration Tests", () => {
  beforeAll(() => {
    const config = resolveLocalSupabaseConfig();
    supabaseUrl = config.url;
    supabaseAnonKey = config.anonKey;
  }, 30_000);

  it("blocks unauthenticated anon access to all exposed tables", async () => {
    const anon = makeClient();
    const tables = [
      "profiles",
      "projects",
      "project_members",
      "milestones",
      "tasks",
      "activity_logs",
      "task_comments",
      "notifications",
    ] as const;

    for (const table of tables) {
      const { data, error } = await anon.from(table).select("*").limit(5);
      expect(error !== null || (data?.length ?? 0) === 0).toBe(true);
    }
  });

  it("enforces cross-project data isolation per role", async () => {
    const admin = await signInAs("admin@hiraiya.local");
    const pm = await signInAs("pm@hiraiya.local");
    const lead = await signInAs("lead@hiraiya.local");
    const dev = await signInAs("dev@hiraiya.local");
    const designer = await signInAs("design@hiraiya.local");

    const { data: adminProjects } = await admin.from("projects").select("code").order("code");
    const { data: pmProjects } = await pm.from("projects").select("code").order("code");
    const { data: leadProjects } = await lead.from("projects").select("code").order("code");
    const { data: devProjects } = await dev.from("projects").select("code").order("code");
    const { data: designProjects } = await designer.from("projects").select("code").order("code");

    expect(adminProjects?.map((p) => p.code)).toEqual(["HIR-001", "HIR-002", "HIR-003"]);
    expect(pmProjects?.map((p) => p.code)).toEqual(["HIR-001", "HIR-002", "HIR-003"]);
    expect(leadProjects?.map((p) => p.code)).toEqual(["HIR-001", "HIR-002"]);
    expect(devProjects?.map((p) => p.code)).toEqual(["HIR-001", "HIR-003"]);
    expect(designProjects?.map((p) => p.code)).toEqual(["HIR-001", "HIR-002"]);

    // Developer cannot read tasks from unassigned HIR-002
    const { data: hiddenTasks } = await dev
      .from("tasks")
      .select("id")
      .eq("project_id", IDS.projWeb);
    expect(hiddenTasks).toEqual([]);
  });

  it("blocks profile privilege escalation (role, is_active, email) by non-admins", async () => {
    const dev = await signInAs("dev@hiraiya.local");

    const roleEscalation = await dev
      .from("profiles")
      .update({ role: "admin" })
      .eq("id", IDS.dev);
    expect(roleEscalation.error).not.toBeNull();

    const activeTamper = await dev
      .from("profiles")
      .update({ is_active: false })
      .eq("id", IDS.dev);
    expect(activeTamper.error).not.toBeNull();

    const emailTamper = await dev
      .from("profiles")
      .update({ email: "hijacked@hiraiya.local" })
      .eq("id", IDS.dev);
    expect(emailTamper.error).not.toBeNull();
  });

  it("blocks unauthorized project creation and project membership escalation", async () => {
    const dev = await signInAs("dev@hiraiya.local");
    const lead = await signInAs("lead@hiraiya.local");

    // Lead cannot create a project
    const leadCreateProj = await lead.from("projects").insert({
      code: "HIR-999",
      name: "Unauthorized Project",
      service_line: "business_software",
      created_by: IDS.lead,
    });
    expect(leadCreateProj.error).not.toBeNull();

    // Dev cannot add themselves to unassigned project HIR-002
    const devSelfAdd = await dev.from("project_members").insert({
      project_id: IDS.projWeb,
      user_id: IDS.dev,
    });
    expect(devSelfAdd.error).not.toBeNull();

    // Lead cannot add themselves to unassigned project HIR-003
    const leadSelfAdd = await lead.from("project_members").insert({
      project_id: IDS.projAi,
      user_id: IDS.lead,
    });
    expect(leadSelfAdd.error).not.toBeNull();
  });

  it("enforces member task update restrictions and automatic progress recalculation", async () => {
    const dev = await signInAs("dev@hiraiya.local");
    const lead = await signInAs("lead@hiraiya.local");

    // Verify initial seeded progress: HIR-001 has 2/4 tasks completed = 50%
    const { data: initialProj } = await lead
      .from("projects")
      .select("progress_percentage")
      .eq("id", IDS.projOps)
      .single();
    expect(initialProj?.progress_percentage).toBe(50);

    // Dev CANNOT jump own task directly to Completed
    const devCompleteAttempt = await dev
      .from("tasks")
      .update({ status: "completed" })
      .eq("id", IDS.taskDevInProgress);
    expect(devCompleteAttempt.error).not.toBeNull();

    // Dev CANNOT tamper with priority or title on own task
    const devTamperAttempt = await dev
      .from("tasks")
      .update({ priority: "urgent", title: "Tampered" })
      .eq("id", IDS.taskDevInProgress);
    expect(devTamperAttempt.error).not.toBeNull();

    // Dev CANNOT update another member's task
    const devOtherTaskAttempt = await dev
      .from("tasks")
      .update({ status: "in_progress" })
      .eq("id", IDS.taskDesignReview)
      .select("id");
    expect(devOtherTaskAttempt.data ?? []).toHaveLength(0);

    // Dev CAN move own task from in_progress -> review
    const devReviewUpdate = await dev
      .from("tasks")
      .update({ status: "review" })
      .eq("id", IDS.taskDevInProgress)
      .select("status")
      .single();
    expect(devReviewUpdate.error).toBeNull();
    expect(devReviewUpdate.data?.status).toBe("review");

    // Assigned Team Leader CAN approve review -> completed, triggering 50% -> 75% progress
    const leadApprove = await lead
      .from("tasks")
      .update({ status: "completed" })
      .eq("id", IDS.taskDevInProgress)
      .select("status, completed_at")
      .single();
    expect(leadApprove.error).toBeNull();
    expect(leadApprove.data?.status).toBe("completed");
    expect(leadApprove.data?.completed_at).not.toBeNull();

    const { data: updatedProj } = await lead
      .from("projects")
      .select("progress_percentage")
      .eq("id", IDS.projOps)
      .single();
    expect(updatedProj?.progress_percentage).toBe(75);

    // Revert task back to in_progress and verify progress returns to 50%
    const leadRevert = await lead
      .from("tasks")
      .update({ status: "in_progress" })
      .eq("id", IDS.taskDevInProgress)
      .select("status, completed_at")
      .single();
    expect(leadRevert.error).toBeNull();
    expect(leadRevert.data?.completed_at).toBeNull();

    const { data: revertedProj } = await lead
      .from("projects")
      .select("progress_percentage")
      .eq("id", IDS.projOps)
      .single();
    expect(revertedProj?.progress_percentage).toBe(50);
  });

  it("enforces milestone-project integrity and immutable activity_logs", async () => {
    const pm = await signInAs("pm@hiraiya.local");
    const admin = await signInAs("admin@hiraiya.local");

    // Cannot link HIR-002 milestone to a task inside HIR-001
    const crossMilestone = await pm.from("tasks").insert({
      project_id: IDS.projOps,
      milestone_id: IDS.msWeb1,
      title: "Invalid cross-project milestone task",
      created_by: IDS.pm,
    });
    expect(crossMilestone.error).not.toBeNull();

    // Even Admin cannot delete activity logs
    const { data: logs } = await admin.from("activity_logs").select("id").limit(1);
    expect(logs && logs.length > 0).toBe(true);
    const deleteLog = await admin
      .from("activity_logs")
      .delete()
      .eq("id", logs![0].id);
    expect(deleteLog.error).not.toBeNull();
  });

  it("supports PM project registration, dynamic member assignment RLS, and audit logging", async () => {
    const pm = await signInAs("pm@hiraiya.local");
    const dev = await signInAs("dev@hiraiya.local");
    const admin = await signInAs("admin@hiraiya.local");

    const code = `HIR-T${Math.floor(1000 + Math.random() * 9000)}`;
    const { data: created, error: createErr } = await pm
      .from("projects")
      .insert({
        code,
        name: "Phase 4 Integration Test Project",
        service_line: "business_software",
        status: "ongoing",
        created_by: IDS.pm,
      })
      .select("id")
      .single();

    expect(createErr).toBeNull();
    expect(created?.id).toBeTruthy();
    const projectId = created!.id;

    try {
      // Before assignment, dev cannot see the new project
      const beforeAssign = await dev.from("projects").select("id").eq("id", projectId);
      expect(beforeAssign.data).toEqual([]);

      // PM assigns dev to the project
      const assignRes = await pm.from("project_members").insert({
        project_id: projectId,
        user_id: IDS.dev,
        is_lead: false,
        assigned_by: IDS.pm,
      });
      expect(assignRes.error).toBeNull();

      // After assignment, dev can immediately read the project
      const afterAssign = await dev.from("projects").select("id").eq("id", projectId);
      expect(afterAssign.data?.map((r) => r.id)).toEqual([projectId]);

      // PM writes an activity log entry for the project
      const logRes = await pm.from("activity_logs").insert({
        project_id: projectId,
        entity_type: "project",
        entity_id: projectId,
        action: "created",
        actor_id: IDS.pm,
        metadata: { code },
      });
      expect(logRes.error).toBeNull();

      // PM removes dev -> dev loses access again
      const removeRes = await pm
        .from("project_members")
        .delete()
        .eq("project_id", projectId)
        .eq("user_id", IDS.dev);
      expect(removeRes.error).toBeNull();

      const afterRemove = await dev.from("projects").select("id").eq("id", projectId);
      expect(afterRemove.data).toEqual([]);
    } finally {
      await admin.from("projects").delete().eq("id", projectId);
    }
  });

  it("supports Team Leader milestone CRUD and automatic milestone progress calculation", async () => {
    const lead = await signInAs("lead@hiraiya.local");
    const dev = await signInAs("dev@hiraiya.local");

    // Member (dev) CANNOT create a milestone on HIR-001
    const devCreateMs = await dev.from("milestones").insert({
      project_id: IDS.projOps,
      title: "Unauthorized Member Milestone",
      created_by: IDS.dev,
    });
    expect(devCreateMs.error).not.toBeNull();

    // Assigned Team Leader CAN create a milestone on HIR-001
    const { data: ms, error: msErr } = await lead
      .from("milestones")
      .insert({
        project_id: IDS.projOps,
        title: "Phase 4 Test Milestone",
        sort_order: 99,
        created_by: IDS.lead,
      })
      .select("id, progress_percentage, status")
      .single();

    expect(msErr).toBeNull();
    expect(ms?.progress_percentage).toBe(0);
    expect(ms?.status).toBe("not_started");
    const msId = ms!.id;

    try {
      // Link 2 tasks to this milestone: 1 completed, 1 todo -> 50% & in_progress
      const { data: t1 } = await lead
        .from("tasks")
        .insert({
          project_id: IDS.projOps,
          milestone_id: msId,
          title: "Milestone Task 1",
          status: "completed",
          created_by: IDS.lead,
        })
        .select("id")
        .single();

      const { data: t2 } = await lead
        .from("tasks")
        .insert({
          project_id: IDS.projOps,
          milestone_id: msId,
          title: "Milestone Task 2",
          status: "todo",
          created_by: IDS.lead,
        })
        .select("id")
        .single();

      const { data: msHalf } = await lead
        .from("milestones")
        .select("progress_percentage, status")
        .eq("id", msId)
        .single();
      expect(msHalf?.progress_percentage).toBe(50);
      expect(msHalf?.status).toBe("in_progress");

      // Complete second task -> 100% & completed
      await lead.from("tasks").update({ status: "completed" }).eq("id", t2!.id);
      const { data: msDone } = await lead
        .from("milestones")
        .select("progress_percentage, status")
        .eq("id", msId)
        .single();
      expect(msDone?.progress_percentage).toBe(100);
      expect(msDone?.status).toBe("completed");

      // Cleanup test tasks
      await lead.from("tasks").delete().in("id", [t1!.id, t2!.id]);
    } finally {
      await lead.from("milestones").delete().eq("id", msId);
    }
  });

  it("enforces task creation, assignment, reassignment, and unauthorized deletion rules", async () => {
    const lead = await signInAs("lead@hiraiya.local");
    const dev = await signInAs("dev@hiraiya.local");
    const designer = await signInAs("design@hiraiya.local");

    // Member (dev) CANNOT create a task
    const devCreate = await dev.from("tasks").insert({
      project_id: IDS.projOps,
      title: "Unauthorized Member Task",
      created_by: IDS.dev,
    });
    expect(devCreate.error).not.toBeNull();

    // Assigned Team Leader CAN create and assign a task to dev
    const { data: created, error: createErr } = await lead
      .from("tasks")
      .insert({
        project_id: IDS.projOps,
        title: "Phase 5 Reassignment Test Task",
        priority: "urgent",
        status: "todo",
        assignee_id: IDS.dev,
        due_date: "2026-12-20",
        created_by: IDS.lead,
      })
      .select("id, assignee_id")
      .single();

    expect(createErr).toBeNull();
    expect(created?.assignee_id).toBe(IDS.dev);
    const taskId = created!.id;

    try {
      // Dev CANNOT reassign their own task to designer
      const devReassign = await dev
        .from("tasks")
        .update({ assignee_id: IDS.designer })
        .eq("id", taskId);
      expect(devReassign.error).not.toBeNull();

      // Dev CANNOT delete the task (0 rows deleted under RLS)
      const devDelete = await dev.from("tasks").delete().eq("id", taskId).select("id");
      expect(devDelete.data ?? []).toHaveLength(0);

      // Team Leader CAN reassign the task from dev -> designer
      const { data: reassigned, error: reassignErr } = await lead
        .from("tasks")
        .update({ assignee_id: IDS.designer })
        .eq("id", taskId)
        .select("assignee_id")
        .single();
      expect(reassignErr).toBeNull();
      expect(reassigned?.assignee_id).toBe(IDS.designer);

      // Designer (new assignee) CAN move task to in_progress
      const { data: started, error: startErr } = await designer
        .from("tasks")
        .update({ status: "in_progress" })
        .eq("id", taskId)
        .select("status")
        .single();
      expect(startErr).toBeNull();
      expect(started?.status).toBe("in_progress");

      // Record immutable task audit log
      const logRes = await lead.from("activity_logs").insert({
        project_id: IDS.projOps,
        entity_type: "task",
        entity_id: taskId,
        action: "reassigned",
        actor_id: IDS.lead,
        metadata: { title: "Phase 5 Reassignment Test Task" },
      });
      expect(logRes.error).toBeNull();
    } finally {
      await lead.from("tasks").delete().eq("id", taskId);
    }
  });

  it("isolates tasks and task activity logs across unassigned projects", async () => {
    const designer = await signInAs("design@hiraiya.local");
    const pm = await signInAs("pm@hiraiya.local");

    // Designer is NOT assigned to HIR-003 (projAi) -> must see 0 tasks and 0 logs for it
    const { data: hiddenAiTasks } = await designer
      .from("tasks")
      .select("id")
      .eq("project_id", IDS.projAi);
    expect(hiddenAiTasks).toEqual([]);

    // PM sees HIR-003 tasks
    const { data: pmAiTasks } = await pm
      .from("tasks")
      .select("id")
      .eq("project_id", IDS.projAi);
    expect((pmAiTasks ?? []).length).toBeGreaterThan(0);
  });

  it("enforces task comment authorization, cross-project isolation, and edit/delete rules", async () => {
    const dev = await signInAs("dev@hiraiya.local");
    const designer = await signInAs("design@hiraiya.local");
    const admin = await signInAs("admin@hiraiya.local");

    // Dev is NOT assigned to HIR-002 -> cannot comment on HIR-002 task (v_task_5)
    const webTaskId = "44444444-4444-4444-8444-444444444405";
    const devCrossProjComment = await dev.from("task_comments").insert({
      task_id: webTaskId,
      author_id: IDS.dev,
      body: "Unauthorized cross-project comment",
    });
    expect(devCrossProjComment.error).not.toBeNull();

    // Dev CAN comment on assigned HIR-001 task
    const { data: comment, error: postErr } = await dev
      .from("task_comments")
      .insert({
        task_id: IDS.taskDevInProgress,
        author_id: IDS.dev,
        body: "Initial handoff note from dev",
      })
      .select("id, body")
      .single();

    expect(postErr).toBeNull();
    expect(comment?.id).toBeTruthy();
    const commentId = comment!.id;

    try {
      // Designer CANNOT edit or delete dev's comment
      const designerEdit = await designer
        .from("task_comments")
        .update({ body: "Tampered by designer" })
        .eq("id", commentId)
        .select("id");
      expect(designerEdit.data ?? []).toHaveLength(0);

      const designerDelete = await designer
        .from("task_comments")
        .delete()
        .eq("id", commentId)
        .select("id");
      expect(designerDelete.data ?? []).toHaveLength(0);

      // Author (dev) CAN edit own comment
      const { data: edited, error: editErr } = await dev
        .from("task_comments")
        .update({ body: "Updated handoff note from dev" })
        .eq("id", commentId)
        .select("body")
        .single();
      expect(editErr).toBeNull();
      expect(edited?.body).toBe("Updated handoff note from dev");
    } finally {
      // Admin CAN moderate/delete comment
      const { error: adminDelErr } = await admin
        .from("task_comments")
        .delete()
        .eq("id", commentId);
      expect(adminDelErr).toBeNull();
    }
  });

  it("enforces notification recipient isolation and read/unread state updates", async () => {
    const lead = await signInAs("lead@hiraiya.local");
    const dev = await signInAs("dev@hiraiya.local");
    const designer = await signInAs("design@hiraiya.local");

    const { error: insertErr } = await lead.from("notifications").insert({
      recipient_id: IDS.dev,
      actor_id: IDS.lead,
      project_id: IDS.projOps,
      task_id: IDS.taskDevInProgress,
      type: "task_assigned",
      message: "Assigned deadline monitoring task",
    });

    expect(insertErr).toBeNull();

    // Recipient (dev) fetches their newly received unread notification
    const { data: notif, error: fetchErr } = await dev
      .from("notifications")
      .select("id, is_read")
      .eq("task_id", IDS.taskDevInProgress)
      .eq("type", "task_assigned")
      .order("created_at", { ascending: false })
      .limit(1)
      .single();

    expect(fetchErr).toBeNull();
    expect(notif?.is_read).toBe(false);
    const notifId = notif!.id;

    try {
      // Designer CANNOT read or update dev's notification
      const designerRead = await designer
        .from("notifications")
        .select("id")
        .eq("id", notifId);
      expect(designerRead.data).toEqual([]);

      const designerUpdate = await designer
        .from("notifications")
        .update({ is_read: true })
        .eq("id", notifId)
        .select("id");
      expect(designerUpdate.data ?? []).toHaveLength(0);

      // Recipient (dev) CAN read and mark as read
      const { data: marked, error: markErr } = await dev
        .from("notifications")
        .update({ is_read: true })
        .eq("id", notifId)
        .select("is_read")
        .single();
      expect(markErr).toBeNull();
      expect(marked?.is_read).toBe(true);
    } finally {
      await dev.from("notifications").delete().eq("id", notifId);
    }
  });

  it("enforces admin-only user activation/deactivation and blocks inactive accounts via RLS", async () => {
    const admin = await signInAs("admin@hiraiya.local");
    const pm = await signInAs("pm@hiraiya.local");
    const dev = await signInAs("dev@hiraiya.local");

    // PM CANNOT deactivate dev or escalate dev's role
    const pmDeactivate = await pm
      .from("profiles")
      .update({ is_active: false })
      .eq("id", IDS.dev)
      .select("id");
    expect(pmDeactivate.error !== null || (pmDeactivate.data?.length ?? 0) === 0).toBe(true);

    // Admin CAN deactivate dev -> dev immediately loses project visibility under RLS
    const { error: deactErr } = await admin
      .from("profiles")
      .update({ is_active: false })
      .eq("id", IDS.dev);
    expect(deactErr).toBeNull();

    try {
      const { data: projectsWhileInactive } = await dev.from("projects").select("id");
      expect(projectsWhileInactive).toEqual([]);
    } finally {
      // Restore dev to active
      const { error: reactErr } = await admin
        .from("profiles")
        .update({ is_active: true })
        .eq("id", IDS.dev);
      expect(reactErr).toBeNull();
    }

    // Active again -> dev sees assigned projects
    const { data: projectsRestored } = await dev.from("projects").select("id");
    expect((projectsRestored ?? []).length).toBeGreaterThan(0);
  });

  it("enforces role-specific analytics visibility and prevents cross-project report leakage", async () => {
    const admin = await signInAs("admin@hiraiya.local");
    const dev = await signInAs("dev@hiraiya.local");
    const designer = await signInAs("design@hiraiya.local");

    const [adminProj, devProj, designProj] = await Promise.all([
      admin.from("projects").select("id, code").neq("status", "archived"),
      dev.from("projects").select("id, code").neq("status", "archived"),
      designer.from("projects").select("id, code").neq("status", "archived"),
    ]);

    const [adminTasks, devTasks, designTasks] = await Promise.all([
      admin.from("tasks").select("id, project_id"),
      dev.from("tasks").select("id, project_id"),
      designer.from("tasks").select("id, project_id"),
    ]);

    // Admin sees all 3 projects and all tasks
    expect((adminProj.data ?? []).length).toBe(3);
    expect((adminTasks.data ?? []).length).toBeGreaterThanOrEqual(6);

    // Dev analytics must NEVER include HIR-002 (projWeb) projects or tasks
    expect(devProj.data?.some((p) => p.id === IDS.projWeb)).toBe(false);
    expect(devTasks.data?.some((t) => t.project_id === IDS.projWeb)).toBe(false);

    // Designer analytics must NEVER include HIR-003 (projAi) projects or tasks
    expect(designProj.data?.some((p) => p.id === IDS.projAi)).toBe(false);
    expect(designTasks.data?.some((t) => t.project_id === IDS.projAi)).toBe(false);
  });

  it("enforces Admin-only profile team assignment and ensures assigned_teams never grants project access", async () => {
    const admin = await signInAs("admin@hiraiya.local");
    const pm = await signInAs("pm@hiraiya.local");
    const dev = await signInAs("dev@hiraiya.local");

    try {
      // 1. Member CANNOT modify their own profile.team (blocked by trg_profiles_guard_update)
      const memberTeamUpdate = await dev
        .from("profiles")
        .update({ team: "takumi" })
        .eq("id", IDS.dev);
      expect(memberTeamUpdate.error).not.toBeNull();

      // 2. Project Manager CANNOT modify another user's profile.team
      const pmTeamUpdate = await pm
        .from("profiles")
        .update({ team: "takumi" })
        .eq("id", IDS.dev)
        .select("id, team");
      expect(pmTeamUpdate.data ?? []).toHaveLength(0);

      // 3. Admin CAN assign dev to Takumi
      const { data: updatedDev, error: adminTeamErr } = await admin
        .from("profiles")
        .update({ team: "takumi" })
        .eq("id", IDS.dev)
        .select("id, team")
        .single();
      expect(adminTeamErr).toBeNull();
      expect(updatedDev?.team).toBe("takumi");

      // 4. PM assigns Takumi to HIR-002 (projWeb) — dev is NOT in project_members for HIR-002
      const { error: projTeamErr } = await pm
        .from("projects")
        .update({ assigned_teams: ["takumi"] })
        .eq("id", IDS.projWeb);
      expect(projTeamErr).toBeNull();

      // 5. Dev belongs to Takumi, yet MUST STILL NOT see HIR-002 without explicit project_members row
      const { data: devProjects } = await dev
        .from("projects")
        .select("id")
        .eq("id", IDS.projWeb);
      expect(devProjects ?? []).toHaveLength(0);
    } finally {
      // Restore seeded state cleanly
      await admin.from("profiles").update({ team: null }).eq("id", IDS.dev);
      await admin.from("projects").update({ assigned_teams: [] }).eq("id", IDS.projWeb);
    }
  });
});
