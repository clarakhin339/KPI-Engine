import type {
  Capability,
  Employee,
  ID,
  Role,
  RoleAssignment
} from './types';

export interface AccessData {
  employees: Employee[];
  roles: Role[];
  assignments: RoleAssignment[];
}

export interface Grant {
  assignment: RoleAssignment;
  role: Role;
}

export function grantsOf(data: AccessData, userId: ID): Grant[] {
  return data.assignments.
  filter((assignment) => assignment.employeeId === userId).
  flatMap((assignment) => {
    const role = data.roles.find((r) => r.id === assignment.roleId);
    return role ? [{ assignment, role }] : [];
  });
}

export function hasCapability(data: AccessData, userId: ID, capability: Capability): boolean {
  return grantsOf(data, userId).some((grant) => grant.role.capabilities.includes(capability));
}

export function covers(grant: Grant, employee: Employee): boolean {
  return grant.assignment.teamId === null ?
  grant.role.scope === 'global' :
  grant.assignment.teamId === employee.teamId;
}

export function canSeeEmployee(data: AccessData, userId: ID, employee: Employee): boolean {
  return grantsOf(data, userId).some((grant) => covers(grant, employee));
}

export function scoringLabel(data: AccessData, user: Employee): string {
  if (user.external) return 'Give feedback';
  const global = grantsOf(data, user.id).some(
    (grant) => grant.assignment.teamId === null && grant.role.capabilities.includes('score')
  );
  return global ? 'Score employees' : 'Score my team';
}
