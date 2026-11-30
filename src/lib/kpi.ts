import { grantsOf, hasCapability, type AccessData } from './permissions';
import type {
  Employee,
  EmployeeKpiEvaluation,
  EvaluationCycle,
  EvaluatorGroup,
  EvaluatorSubmissionStatus,
  ID,
  KpiEvaluationCriterion,
  KpiEvaluationStatus,
  KpiTemplateCriterion
} from './types';

export const REQUIRED_EVALUATOR_GROUPS: EvaluatorGroup[] = ['team_lead', 'pm', 'hr'];

export function evaluatorGroupLabel(group: EvaluatorGroup) {
  return group === 'team_lead' ? 'Team Lead' : group === 'pm' ? 'PM' : 'HR';
}

export function totalTemplateMarks(items: KpiTemplateCriterion[]) {
  return items.reduce((sum, item) => sum + item.maxMarks, 0);
}

export function criteriaForEvaluator(
evaluation: EmployeeKpiEvaluation,
evaluatorId: ID)
: KpiEvaluationCriterion[] {
  return evaluation.criteria.filter((criterion) => criterion.evaluatorId === evaluatorId);
}

export function criteriaForGroup(
evaluation: EmployeeKpiEvaluation,
group: EvaluatorGroup)
: KpiEvaluationCriterion[] {
  return evaluation.criteria.filter((criterion) => criterion.evaluatorGroup === group);
}

export function evaluatorGroupStatus(
evaluation: EmployeeKpiEvaluation,
group: EvaluatorGroup)
: EvaluatorSubmissionStatus {
  const criteria = criteriaForGroup(evaluation, group);
  if (!criteria.length || criteria.every((criterion) => criterion.status === 'pending')) return 'pending';
  return criteria.every((criterion) => criterion.status === 'submitted') ? 'submitted' : 'in-progress';
}

export function evaluationProgress(evaluation: EmployeeKpiEvaluation) {
  const submitted = evaluation.criteria.filter((criterion) => criterion.status === 'submitted').length;
  return { submitted, total: evaluation.criteria.length };
}

export function allEvaluatorGroupsPresent(evaluation: EmployeeKpiEvaluation) {
  return REQUIRED_EVALUATOR_GROUPS.every((group) => criteriaForGroup(evaluation, group).length > 0);
}

export function allRequiredSubmitted(evaluation: EmployeeKpiEvaluation) {
  return allEvaluatorGroupsPresent(evaluation) &&
  evaluation.criteria.every((criterion) => criterion.status === 'submitted');
}

export function nextEvaluationStatus(evaluation: EmployeeKpiEvaluation): KpiEvaluationStatus {
  if (evaluation.status === 'approved' || evaluation.status === 'closed') return evaluation.status;
  if (allRequiredSubmitted(evaluation)) return 'all-completed';
  if (evaluation.criteria.some((criterion) => criterion.status !== 'pending')) return 'in-progress';
  return evaluation.status === 'draft' ? 'draft' : 'ready';
}

export function finalMarks(evaluation: EmployeeKpiEvaluation) {
  return evaluation.criteria.reduce((sum, criterion) => sum + (criterion.score ?? 0), 0);
}

export function scorePercentage(marks: number | null, totalMarks: number) {
  if (marks === null || !totalMarks) return null;
  return Math.round(marks / totalMarks * 1000) / 10;
}

function dateOnly(value: string) {
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function workedDaysInPeriod(employee: Employee, cycle: EvaluationCycle) {
  const hire = dateOnly(employee.hireDate);
  const start = dateOnly(cycle.startDate);
  const end = dateOnly(cycle.endDate);
  if (!hire || !start || !end) return 0;
  const first = hire > start ? hire : start;
  if (first > end) return 0;
  return Math.floor((end.getTime() - first.getTime()) / 86400000) + 1;
}

export function eligibleForCycle(employee: Employee, cycle: EvaluationCycle) {
  return !employee.external && employee.status === 'active' && workedDaysInPeriod(employee, cycle) >= 120;
}

export function evaluatorOptions(
data: AccessData,
group: EvaluatorGroup,
evaluatee?: Employee)
: Employee[] {
  const all = data.employees.filter((employee) =>
  employee.status === 'active' && !employee.external &&
  grantsOf(data, employee.id).some(
    (grant) => grant.role.evaluatorGroup === group && grant.role.capabilities.includes('score')
  )
  );
  if (!evaluatee?.teamId) return all;
  const scoped = all.filter((employee) =>
  grantsOf(data, employee.id).some(
    (grant) =>
    grant.role.evaluatorGroup === group &&
    grant.role.capabilities.includes('score') &&
    (grant.assignment.teamId === null || grant.assignment.teamId === evaluatee.teamId)
  )
  );
  return scoped.length ? scoped : all;
}

export function canSeeKpiEvaluation(
data: AccessData,
userId: ID,
evaluation: EmployeeKpiEvaluation)
: boolean {
  if (evaluation.employeeId === userId) return evaluation.status === 'approved' || evaluation.status === 'closed';
  return (
    hasCapability(data, userId, 'manage') ||
    hasCapability(data, userId, 'view_reports') ||
    hasCapability(data, userId, 'approve') ||
    criteriaForEvaluator(evaluation, userId).length > 0
  );
}
