"use client";

import React, { useId, useState } from "react";
import { Users } from "lucide-react";
import { ConfirmDialog, GlassCard, StatusBadge, focusRingClassName } from "@/components/ui";
import { ROLE_VALUES, type Role } from "@/lib/constants";
import { ADMIN_ACTIONS } from "@/lib/admin/constants";
import { cn } from "@/lib/utils";
import type { AdminUser } from "@/types/admin";
import {
  fieldClassName,
  mutedTextClassName,
  panelHeadingClassName,
  rowActionClassName,
  tableBodyClassName,
  tableHeadClassName,
} from "./admin-styles";
import type { RunAdminAction } from "./use-admin-action";

interface UsersTabProps {
  users: readonly AdminUser[];
  /** The signed-in admin; their own role and suspension are read-only. */
  viewerId: string;
  busy: boolean;
  onAction: RunAdminAction;
}

interface UserRowProps {
  user: AdminUser;
  isSelf: boolean;
  busy: boolean;
  onAction: RunAdminAction;
  onRequestSuspend: (user: AdminUser) => void;
}

/**
 * Role changes are staged in the select and applied with an explicit button,
 * so arrowing through options never fires a request (WCAG 3.2.2 On Input).
 */
function UserRow({
  user,
  isSelf,
  busy,
  onAction,
  onRequestSuspend,
}: UserRowProps): React.ReactElement {
  const selectId = useId();
  const [role, setRole] = useState<Role>(user.role);
  const roleChanged = role !== user.role;
  const locked = busy || isSelf;

  const applyRole = (): void => {
    void onAction(
      { action: ADMIN_ACTIONS.UPDATE_USER, userId: user.id, role },
      `Updated ${user.name}'s role to ${role}`
    );
  };

  const reinstate = (): void => {
    void onAction(
      { action: ADMIN_ACTIONS.UPDATE_USER, userId: user.id, isSuspended: false },
      `${user.name} reinstated`
    );
  };

  return (
    <tr>
      <th scope="row" className="py-2.5 pr-3 text-left font-semibold">
        {user.name}
        {isSelf && <span className={cn("ml-1 font-normal", mutedTextClassName)}>(you)</span>}
      </th>
      <td className="py-2.5 pr-3 text-slate-700 dark:text-slate-300">{user.email}</td>
      <td className="py-2.5 pr-3">
        <div className="flex items-center gap-1.5">
          <label htmlFor={selectId} className="sr-only">
            Role for {user.name}
          </label>
          <select
            id={selectId}
            value={role}
            disabled={locked}
            onChange={(e) => setRole(e.target.value as Role)}
            className={cn(fieldClassName, "w-auto min-h-8 px-2 py-1")}
          >
            {ROLE_VALUES.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
          {roleChanged && !isSelf && (
            <button
              type="button"
              disabled={busy}
              onClick={applyRole}
              aria-label={`Apply role ${role} for ${user.name}`}
              className={rowActionClassName("success")}
            >
              Apply
            </button>
          )}
        </div>
      </td>
      <td className="py-2.5 pr-3">
        <StatusBadge status={user.isSuspended ? "SUSPENDED" : "ACTIVE"} />
      </td>
      <td className="py-2.5 text-right">
        <button
          type="button"
          disabled={locked}
          onClick={() => (user.isSuspended ? reinstate() : onRequestSuspend(user))}
          aria-label={`${user.isSuspended ? "Reinstate" : "Suspend"} ${user.name}`}
          className={rowActionClassName(user.isSuspended ? "success" : "danger")}
        >
          {user.isSuspended ? "Reinstate" : "Suspend"}
        </button>
      </td>
    </tr>
  );
}

/** Account roles and suspensions (ADMIN only). */
export function UsersTab({ users, viewerId, busy, onAction }: UsersTabProps): React.ReactElement {
  const headingId = useId();
  const [suspendTarget, setSuspendTarget] = useState<AdminUser | null>(null);

  const confirmSuspend = (): void => {
    if (!suspendTarget) return;
    const target = suspendTarget;
    setSuspendTarget(null);
    void onAction(
      { action: ADMIN_ACTIONS.UPDATE_USER, userId: target.id, isSuspended: true },
      `${target.name} suspended`
    );
  };

  return (
    <GlassCard as="section" aria-labelledby={headingId} className="p-5">
      <h3 id={headingId} className={cn(panelHeadingClassName, "mb-3")}>
        <Users aria-hidden="true" className="h-4 w-4 text-violet-700 dark:text-violet-400" />
        Campus Users &amp; Permissions
      </h3>
      <div
        role="region"
        aria-label="Campus users table"
        tabIndex={0}
        className={cn("overflow-x-auto rounded-lg", focusRingClassName)}
      >
        <table className="w-full text-left text-xs">
          <caption className="sr-only">
            Campus users with their role and account status. Your own account is read-only.
          </caption>
          <thead className={tableHeadClassName}>
            <tr>
              <th scope="col" className="py-2 pr-3">
                Name
              </th>
              <th scope="col" className="py-2 pr-3">
                Email
              </th>
              <th scope="col" className="py-2 pr-3">
                Role
              </th>
              <th scope="col" className="py-2 pr-3">
                Status
              </th>
              <th scope="col" className="py-2 text-right">
                Manage
              </th>
            </tr>
          </thead>
          <tbody className={tableBodyClassName}>
            {users.map((user) => (
              <UserRow
                // Re-mount when the saved role changes so the staged value resets.
                key={`${user.id}:${user.role}`}
                user={user}
                isSelf={user.id === viewerId}
                busy={busy}
                onAction={onAction}
                onRequestSuspend={setSuspendTarget}
              />
            ))}
          </tbody>
        </table>
      </div>

      <ConfirmDialog
        open={suspendTarget !== null}
        destructive
        title={`Suspend ${suspendTarget?.name ?? "this user"}?`}
        description="Suspended users are signed out on their next request and cannot sign in until reinstated."
        confirmLabel="Suspend user"
        onCancel={() => setSuspendTarget(null)}
        onConfirm={confirmSuspend}
      />
    </GlassCard>
  );
}
