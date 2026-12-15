# HIRAIYA – User Guide

Welcome to the **HIRAIYA Project Management & Delivery Tracking System**. This guide explains how to use the platform according to your assigned HIRAIYA role.

---

## Getting Started (All Roles)

1. Navigate to your HIRAIYA Operations URL and sign in at **`/login`** using your company email and password provisioned by Management.
2. Use the **left Deep Slate sidebar** (or the mobile menu button on smaller screens) to navigate between **Dashboard**, **Projects**, **Tasks**, **Deadlines**, **Team**, **Activity**, and **Analytics**.
3. Click the **Bell icon** in the top header to open your **Notifications** (`/notifications`) for task assignments, review requests, approvals, and comments.
4. Click **Sign out** in the top-right header when finished on a shared device.

---

## 1. Management / Administrator (`admin`)

Administrators have **organization-wide visibility** and exclusive authority over user accounts.

- **Provision New Accounts:** Go to **Team (`/team`)** → click **Provision Account** → enter Full Name, Work Email, Role, Department, Job Title, and a temporary password (≥10 characters).
- **Manage Roles & Account Status:** Open any member's profile (`/team/[userId]`) to update their Role, Department, Job Title, or toggle **Account Active**. Deactivating an account immediately revokes their workspace access on their next request. *(Safety guard: Administrators cannot demote or deactivate their own account.)*
- **Full Project & Delivery Oversight:** Register and edit projects, assign teams, manage milestones/tasks, moderate comments, review the global **Activity Log (`/activity`)**, and export organization-wide CSV reports from **Analytics (`/analytics`)**.

---

## 2. Project Manager (`project_manager`)

Project Managers have **organization-wide project visibility** to coordinate delivery across HIRAIYA's six service lines.

- **Register a Project:** Go to **Projects (`/projects`)** → click **Register Project** → provide a unique uppercase Project Code (e.g., `HIR-004`), Name, Service Line, Status, Start/Target Delivery dates, Description, and Objectives.
- **Assign Team Members:** Open a project (`/projects/[projectId]`) → in the **Assigned Team** panel, select personnel and optionally mark a **Project Lead**.
- **Structure Milestones:** In **Delivery Milestones**, click **Add Milestone** to create ordered phases with target dates. Milestone progress updates automatically as linked tasks are completed.
- **Monitor Delivery & Reports:** Use **Dashboard (`/`)**, **Deadlines (`/deadlines`)**, and **Analytics (`/analytics`)** (including CSV exports) to track overdue items, delayed projects, and team workload.

---

## 3. Team Leader (`team_leader`)

Team Leaders manage execution on **projects assigned to them**.

- **Coordinate Assigned Projects:** Open any assigned project from **Dashboard** or **Projects** to add/remove team members, create/edit milestones, and break phases into actionable tasks.
- **Create & Assign Tasks:** Inside a project's **Project Tasks** section, click **Add Task**, specify Priority (`Low`, `Medium`, `High`, `Critical`), Milestone Phase, Assignee, and Deadline.
- **Review & Approve Deliverables:** When a team member moves a task to **Review**, you receive an in-app notification. Open the task (`/tasks/[taskId]`), inspect handoff comments, and either transition the stage to **Completed** (automatically updating project & milestone progress) or return it to **In Progress** with feedback.

---

## 4. Team Member — Developers, Designers & Staff (`member`)

Team Members have focused access to **projects and deliverables assigned to them**.

- **Track Your Work:** Use **Tasks (`/tasks`)** with **Ownership → Assigned to Me** (in either **List** or **4-Stage Board** view) and **Deadlines (`/deadlines`)** to prioritize upcoming due dates.
- **Update Task Status:** On your assigned tasks, update the workflow stage through **To Do** → **In Progress** → **Review**. *(Once ready for sign-off, move to **Review** so your Team Leader or Project Manager can approve and mark it **Completed**.)*
- **Collaborate via Comments:** Open any task (`/tasks/[taskId]`) to post progress notes or asset handoff details. You can edit or delete your own comments.
- **Check Workload & Notifications:** View your personal profile under **Team** and check the **Notifications** bell for new assignments and completion approvals.
