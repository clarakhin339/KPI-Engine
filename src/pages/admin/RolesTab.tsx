import { CrudTable, NONE } from '../../components/common/CrudTable';
import { StatusPill } from '../../components/common/StatusPill';
import { useApp } from '../../lib/store';
import type { Capability, RoleAssignment } from '../../lib/types';
import { fullName, uid } from '../../lib/utils';
import { removeById, upsert } from './shared';

const CAPABILITY_INFO: {id: Capability;label: string;hint: string;}[] = [
{ id: 'manage', label: 'Manage', hint: 'Full administration: periods, employees and KPI setup' },
{ id: 'approve', label: 'Approve', hint: 'May review completed evaluations and give final approval' },
{ id: 'view_reports', label: 'View reports', hint: 'Sees evaluation progress and final results' }];


export function capabilityLabel(capability: Capability) {
  return CAPABILITY_INFO.find((info) => info.id === capability)?.label ?? capability;
}

export function RolesTab() {
  const {
    assignments,
    employees,
    teams,
    setAssignments,
    teamById,
    employeeById,
    logAction
  } = useApp();

  const stillManaged = (nextAssignments: RoleAssignment[]) =>
  nextAssignments.some(
    (a) => a.capabilities.includes('manage') && employeeById(a.employeeId)?.status === 'active'
  );

  return (
    <CrudTable<RoleAssignment>
      title="Access & permissions"
      description="What each employee can do, and which department they can see. Scoring is assigned per criterion in Evaluation setup — no access grant is needed to score."
      noun="access grant"
      rows={assignments}
      describe={(a) => fullName(employeeById(a.employeeId))}
      blank={() => ({ id: uid('ra'), employeeId: '', capabilities: [], teamId: teams[0]?.id ?? null })}
      searchValue={(a) => `${fullName(employeeById(a.employeeId))} ${employeeById(a.employeeId)?.employeeCode} ${teamById(a.teamId)?.name}`}
      columns={[
      { key: 'employee', header: 'Employee', sortable: true, pinned: true, value: (a) => fullName(employeeById(a.employeeId)), render: (a) =>
        <div className="min-w-0">
            <p className="truncate font-medium text-fg">{fullName(employeeById(a.employeeId))}</p>
            <p className="truncate font-mono text-2xs text-fgsubtle">{employeeById(a.employeeId)?.employeeCode}</p>
          </div>
      },
      { key: 'capabilities', header: 'Capabilities', value: (a) => a.capabilities.map(capabilityLabel).join(' '), render: (a) =>
        a.capabilities.length ?
        <span className="flex flex-wrap gap-1">
            {a.capabilities.map((capability) => <StatusPill key={capability} status={capabilityLabel(capability)} tone="info" />)}
          </span> :

        <span className="text-xs text-fgsubtle">Visibility only</span>

      },
      { key: 'team', header: 'Visibility', sortable: true, value: (a) => teamById(a.teamId)?.name ?? 'All departments (global)', render: (a) =>
        a.teamId ? teamById(a.teamId)?.name : <StatusPill status="global" tone="info" />
      }]
      }
      fields={[
      {
        key: 'employeeId',
        label: 'Employee',
        type: 'select',
        searchable: true,
        options: employees.map((e) => ({ value: e.id, label: `${fullName(e)} · ${e.employeeCode}${e.external ? ' (external)' : ''}` }))
      },
      {
        key: 'capabilities',
        label: 'Capabilities',
        wide: true,
        render: (draft, patch) =>
        <div>
              <span className="text-sm font-medium text-fg">Capabilities</span>
              <div className="mt-1.5 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {CAPABILITY_INFO.map((cap) =>
            <label key={cap.id} className="flex cursor-pointer items-start gap-2 rounded border border-line p-2 text-sm text-fg">
                    <input
                type="checkbox"
                className="mt-0.5 h-3.5 w-3.5"
                checked={draft.capabilities.includes(cap.id)}
                onChange={(e) =>
                patch({
                  capabilities: e.target.checked ?
                  [...draft.capabilities, cap.id] :
                  draft.capabilities.filter((c) => c !== cap.id)
                })
                } />
              
                    <span>
                      {cap.label}
                      <span className="block text-xs text-fgmuted">{cap.hint}</span>
                    </span>
                  </label>
            )}
              </div>
              <p className="mt-1.5 text-xs text-fgmuted">
                Leave all unchecked for a visibility-only grant. Scoring access never needs a grant — HR assigns evaluators per criterion.
              </p>
            </div>

      },
      {
        key: 'teamId',
        label: 'Department visibility',
        type: 'select',
        nullable: true,
        wide: true,
        helperText: 'Which department this person can see. "All departments" grants global visibility.',
        options: [{ value: NONE, label: 'All departments (global)' }, ...teams.map((t) => ({ value: t.id, label: t.name }))]
      }]
      }
      onSave={(assignment, isNew) => {
        const employee = employeeById(assignment.employeeId);
        if (!employee) return 'Choose an employee.';
        if (employee.external) return 'External people do not need access grants — they score assigned criteria directly.';
        if (assignments.some((a) => a.id !== assignment.id && a.employeeId === assignment.employeeId && a.teamId === assignment.teamId)) {
          return 'This person already has a grant for that scope — edit it instead.';
        }
        const next = { ...assignment, capabilities: Array.from(new Set(assignment.capabilities)) };
        const nextAssignments = isNew ? [...assignments, next] : assignments.map((a) => a.id === assignment.id ? next : a);
        if (!stillManaged(nextAssignments)) return 'That would leave the system without an administrator.';
        upsert(setAssignments, next, isNew);
        logAction(
          isNew ? 'Granted access' : 'Updated access',
          'Access',
          `${fullName(employee)} · ${next.capabilities.map(capabilityLabel).join(' + ') || 'visibility only'}${next.teamId ? ` · ${teamById(next.teamId)?.name}` : ' · global'}`,
          'warning'
        );
        return null;
      }}
      onDelete={(assignment) => {
        const rest = assignments.filter((a) => a.id !== assignment.id);
        if (!stillManaged(rest)) return 'That would leave the system without an administrator.';
        removeById(setAssignments, assignment.id);
        logAction('Removed access grant', 'Access', fullName(employeeById(assignment.employeeId)), 'warning');
        return null;
      }} />);


}
