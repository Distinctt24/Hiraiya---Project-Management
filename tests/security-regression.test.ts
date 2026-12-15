import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import { isValidIsoDateString, isValidUuid } from "@/lib/utils/validation";

const SRC_DIR = path.resolve(import.meta.dirname, "../src");

function collectTsFiles(dir: string): string[] {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectTsFiles(full));
    } else if (entry.name.endsWith(".ts") || entry.name.endsWith(".tsx")) {
      files.push(full);
    }
  }
  return files;
}

describe("Phase 8 Application Security Regression Suite", () => {
  it("validates UUIDs and ISO dates strictly, rejecting injection payloads", () => {
    expect(isValidUuid("22222222-2222-4222-8222-222222222201")).toBe(true);
    expect(isValidUuid("not-a-uuid")).toBe(false);
    expect(isValidUuid("22222222-2222-4222-8222-222222222201' OR 1=1--")).toBe(false);
    expect(isValidUuid("")).toBe(false);

    expect(isValidIsoDateString("2026-12-15")).toBe(true);
    expect(isValidIsoDateString("12/15/2026")).toBe(false);
    expect(isValidIsoDateString("2026-12-15; DROP TABLE tasks;")).toBe(false);
  });

  it("enforces OWASP HTTP security headers in next.config.ts", () => {
    const configContent = fs.readFileSync(
      path.resolve(import.meta.dirname, "../next.config.ts"),
      "utf-8"
    );
    expect(configContent).toContain("X-Frame-Options");
    expect(configContent).toContain("DENY");
    expect(configContent).toContain("X-Content-Type-Options");
    expect(configContent).toContain("nosniff");
    expect(configContent).toContain("Referrer-Policy");
    expect(configContent).toContain("Permissions-Policy");
  });

  it("revokes deactivated user sessions in middleware to prevent redirect loops", () => {
    const mwHelper = fs.readFileSync(path.join(SRC_DIR, "lib/supabase/middleware.ts"), "utf-8");
    const mwMain = fs.readFileSync(path.join(SRC_DIR, "middleware.ts"), "utf-8");
    expect(mwHelper).toContain("is_active");
    expect(mwHelper).toContain("auth.signOut()");
    expect(mwMain).toContain("wasDeactivated");
    expect(mwMain).toContain("account_inactive");
  });

  it("enforces server-side auth, role check (403 for members), date validation, and no-store caching on CSV export API and /analytics", () => {
    const exportRoute = fs.readFileSync(
      path.join(SRC_DIR, "app/api/reports/export/route.ts"),
      "utf-8"
    );
    const analyticsPage = fs.readFileSync(
      path.join(SRC_DIR, "app/(dashboard)/analytics/page.tsx"),
      "utf-8"
    );

    expect(exportRoute).toContain("getAuthenticatedProfile()");
    expect(exportRoute).toContain("status: 401");
    expect(exportRoute).toContain("canAccessAnalyticsAndReports(profile)");
    expect(exportRoute).toContain("status: 403");
    expect(exportRoute).toContain("isValidIsoDateString");
    expect(exportRoute).toContain("no-store");

    expect(analyticsPage).toContain('requireRole(["admin", "project_manager", "team_leader"])');
  });

  it("never imports Supabase admin client or service-role key in any Client Component", () => {
    const allFiles = collectTsFiles(SRC_DIR);
    for (const file of allFiles) {
      const content = fs.readFileSync(file, "utf-8");
      if (content.startsWith('"use client"') || content.startsWith("'use client'")) {
        expect(content).not.toContain("supabase/admin");
        expect(content).not.toContain("SUPABASE_SECRET_KEY");
        expect(content).not.toContain("SUPABASE_SERVICE_ROLE_KEY");
      }
    }
  });

  it("renders accessible access-denied feedback on dashboard for ?error=forbidden redirects", () => {
    const sessionFile = fs.readFileSync(path.join(SRC_DIR, "lib/auth/session.ts"), "utf-8");
    const dashboardPage = fs.readFileSync(path.join(SRC_DIR, "app/(dashboard)/page.tsx"), "utf-8");
    const bannerFile = fs.readFileSync(
      path.join(SRC_DIR, "components/dashboard/AccessDeniedBanner.tsx"),
      "utf-8"
    );

    expect(sessionFile).toContain('redirect("/?error=forbidden")');
    expect(dashboardPage).toContain('params.error === "forbidden"');
    expect(dashboardPage).toContain("<AccessDeniedBanner />");
    expect(bannerFile).toContain('role="alert"');
    expect(bannerFile).toContain('href="/"');
    expect(bannerFile).not.toContain("SUPABASE_SECRET_KEY");
  });
});
