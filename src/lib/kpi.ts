import { canEvaluate, hasCapability, type AccessData } from './permissions';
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

export function evaluatorGroupLabel(group?: EvaluatorGroup | null) {
  return group === 'team_lead' ? 'Team Lead' : group === 'pm' ? 'PM' : group === 'hr' ? 'HR' : '';
}

export function totalTemplateMarks(items: KpiTemplateCriterion[]) {
  return items.reduce((sum, item) => sum + item.maxMarks, 0);
}

export function criteriaForEvaluator(
evaluation: EmployeeKpiEvaluation,
evaluatorId: ID)
: KpiEvaluationCriterion[] {
  if (evaluation.employeeId === evaluatorId) return [];
  return evaluation.criteria.filter((criterion) => criterion.evaluatorId === evaluatorId);
}

export function withValidEvaluators(evaluations: EmployeeKpiEvaluation[], data: AccessData): EmployeeKpiEvaluation[] {
  return evaluations.map((evaluation) => {
    const valid = (evaluatorId: ID) => canEvaluate(data, evaluatorId, evaluation.employeeId);
    if (evaluation.criteria.every((criterion) => valid(criterion.evaluatorId))) return evaluation;
    const others = evaluation.criteria.filter((criterion) => valid(criterion.evaluatorId));
    const fallback = (
    others.find((criterion) => criterion.evaluatorGroup === 'pm') ??
    others.find((criterion) => criterion.evaluatorGroup === 'hr') ??
    others[0])?.evaluatorId ??
    data.employees.find((employee) => !employee.external && employee.status === 'active' && valid(employee.id))?.id;
    if (!fallback) return evaluation;
    const locked = evaluation.status === 'approved' || evaluation.status === 'closed';
    const updated = {
      ...evaluation,
      criteria: evaluation.criteria.map((criterion) =>
      valid(criterion.evaluatorId) ? criterion :
      locked ? { ...criterion, evaluatorId: fallback } :
      { ...criterion, evaluatorId: fallback, score: null, comment: '', status: 'pending' as const, submittedAt: null }
      )
    };
    return locked ? updated : { ...updated, status: nextEvaluationStatus(updated) };
  });
}

export interface EvaluatorProgress {
  evaluatorId: ID;
  total: number;
  submitted: number;
  status: EvaluatorSubmissionStatus;
}

export function progressByEvaluator(evaluation: EmployeeKpiEvaluation): EvaluatorProgress[] {
  const ids = Array.from(new Set(evaluation.criteria.map((criterion) => criterion.evaluatorId)));
  return ids.map((evaluatorId) => {
    const criteria = criteriaForEvaluator(evaluation, evaluatorId);
    const submitted = criteria.filter((criterion) => criterion.status === 'submitted').length;
    const status: EvaluatorSubmissionStatus = criteria.every((criterion) => criterion.status === 'pending') ?
    'pending' :
    submitted === criteria.length ? 'submitted' : 'in-progress';
    return { evaluatorId, total: criteria.length, submitted, status };
  });
}

export function evaluationProgress(evaluation: EmployeeKpiEvaluation) {
  const submitted = evaluation.criteria.filter((criterion) => criterion.status === 'submitted').length;
  return { submitted, total: evaluation.criteria.length };
}

export function allRequiredSubmitted(evaluation: EmployeeKpiEvaluation) {
  return evaluation.criteria.length > 0 && evaluation.criteria.every((criterion) => criterion.status === 'submitted');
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

export function canSeeKpiEvaluation(
data: AccessData,
userId: ID,
evaluation: EmployeeKpiEvaluation)
: boolean {
  if (evaluation.employeeId === userId) return evaluation.status === 'closed';
  return (
    hasCapability(data, userId, 'manage') ||
    hasCapability(data, userId, 'view_reports') ||
    hasCapability(data, userId, 'approve') ||
    criteriaForEvaluator(evaluation, userId).length > 0
  );
}
