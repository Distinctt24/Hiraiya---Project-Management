# HIRAIYA – Project Management Standard Operating Procedure (SOP)

**Document Version:** 1.0
**Applies To:** All HIRAIYA internal personnel (Management, Project Managers, Team Leaders, Developers, Designers, and Operations Staff).
**System of Record:** HIRAIYA Project Management & Delivery Tracking System.

---

## 1. Purpose
Establish a consistent, repeatable operational standard for registering projects, planning milestones, assigning tasks, monitoring deadlines, reviewing deliverables, and reporting delivery health across HIRAIYA's six service lines (*Digital Foundations, Bespoke Experiences, Business Software, Automation & AI, Design & Brand, Growth & Support*).

---

## 2. Project Lifecycle Workflow

### Stage 1 – Project Registration & Ownership
- **Owner:** Project Manager or Administrator.
- **Procedure:**
  1. Register every approved internal or client engagement in **Projects → Register Project** before work begins.
  2. Assign a sequential uppercase code (`HIR-XXX`), select the official Service Line, set initial status (`Pending` or `Ongoing`), and enter clear **Description**, **Objectives**, and **Target Delivery Date**.
  3. Immediately assign at least one **Project Lead** (`Team Leader`) and core team members in the **Assigned Team** panel so authorized personnel gain workspace access.

### Stage 2 – Milestone Planning
- **Owner:** Project Manager or assigned Team Leader.
- **Procedure:**
  1. Divide the project into ordered **Delivery Milestones** (e.g., `#1 Discovery & Architecture`, `#2 Design & Wireframes`, `#3 Core Implementation`, `#4 QA & Refinement`, `#5 Deployment & Handover`).
  2. Set a realistic **Target Date** on every milestone.

### Stage 3 – Task Creation & Assignment
- **Owner:** Assigned Team Leader (or Project Manager).
- **Procedure:**
  1. Break each milestone into clear, actionable tasks with a single accountable **Assignee**, **Priority** (`Low`, `Medium`, `High`, `Critical`), and **Deadline**.
  2. Link every deliverable task to its corresponding **Milestone Phase** so milestone and project completion percentages remain accurate.

### Stage 4 – Execution & 4-Stage Status Transitions
- **Standardized Stages:** `To Do` → `In Progress` → `Review` → `Completed`.
- **Procedure:**
  1. **Starting Work:** Assignee moves task from `To Do` to `In Progress` when actively working on it.
  2. **Submitting for Review:** When complete, Assignee posts a concise handoff summary in **Task Comments** (e.g., PR link, Figma link, or QA notes) and moves the task to `Review`. This automatically notifies the Project Lead.
  3. **Review & Approval:** Team Leader (or PM/Admin) verifies the deliverable and either approves it to `Completed` (triggering automatic progress recalculation and `completed_at` stamping) or returns it to `In Progress` with specific revision comments.

### Stage 5 – Deadline Monitoring & Escalation
- **Cadence:** Daily check by Team Leaders; weekly review by Project Managers & Management.
- **Procedure:**
  1. Check **Deadlines (`/deadlines`)** daily. Address **Overdue** items first, followed by **Due Within 7 Days**.
  2. If a deadline is at risk, the Assignee must post a comment on the task at least 24 hours before the due date so the Team Leader can reprioritize or reassign work.

### Stage 6 – Progress Reporting & Weekly Reviews
- **Cadence:** Weekly operational sync.
- **Procedure:**
  1. Project Managers and Management review **Analytics (`/analytics`)** to inspect **Delayed Projects**, **Review Backlog**, **Overdue Tasks**, and **Team Workload Distribution**.
  2. Export point-in-time CSV reports (**Projects**, **Tasks**, **Delivery Summary**, **Workload**) when archival reporting or supervisor review packets are needed.
  3. Use **Activity Log (`/activity`)** for auditability of status transitions and ownership changes.

### Stage 7 – Project Completion & Archival
- **Owner:** Project Manager or Administrator.
- **Procedure:**
  1. Confirm all tasks are `Completed` (100% progress) and handover documentation is delivered.
  2. Update project status to `Completed` in **Project Settings**.
  3. For historical projects no longer active in daily dashboards, set status to `Archived` (never hard-delete historical delivery records).

---

## 3. Security & Account Hygiene Rules
- Never share login credentials across team members.
- Administrators must deactivate departing interns or personnel immediately via **Team → [Member] → Account Active = Off**, which revokes workspace access while preserving historical audit attribution in `activity_logs`.
- Keep all project discussions, scope clarifications, and review decisions documented inside **Task Comments** rather than scattered ad-hoc messages.
