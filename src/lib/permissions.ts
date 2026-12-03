import type {
  Capability,
  Employee,
  ID,
  RoleAssignment
} from './types';

export interface AccessData {
  employees: Employee[];
  assignments: RoleAssignment[];
}

export function grantsOf(data: AccessData, userId: ID): RoleAssignment[] {
  return data.assignments.filter((assignment) => assignment.employeeId === userId);
}

export function hasCapability(data: AccessData, userId: ID, capability: Capability): boolean {
  return grantsOf(data, userId).some((assignment) => assignment.capabilities.includes(capability));
}

export function canBeEvaluated(data: AccessData, employeeId: ID): boolean {
  return !hasCapability(data, employeeId, 'approve');
}

export function canEvaluate(data: AccessData, evaluatorId: ID, evaluateeId: ID): boolean {
  return (
    evaluatorId !== evaluateeId &&
    !hasCapability(data, evaluatorId, 'approve') &&
    (!hasCapability(data, evaluateeId, 'manage') || hasCapability(data, evaluatorId, 'manage')));
}

export function covers(assignment: RoleAssignment, employee: Employee): boolean {
  return assignment.teamId === null || assignment.teamId === employee.teamId;
}

export function canSeeEmployee(data: AccessData, userId: ID, employee: Employee): boolean {
  return grantsOf(data, userId).some((assignment) => covers(assignment, employee));
}

export function scoringLabel(data: AccessData, user: Employee): string {
  if (user.external) return 'Give feedback';
  const global = grantsOf(data, user.id).some((assignment) => assignment.teamId === null);
  return global ? 'Score employees' : 'Score my team';
}
