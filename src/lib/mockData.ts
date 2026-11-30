import { eligibleForCycle } from './kpi';
import { bandFor } from './scoring';
import type {
  AppNotification,
  AuditLog,
  Branch,
  Employee,
  EmployeeKpiEvaluation,
  EvaluationCycle,
  EvaluatorGroup,
  KpiCriterion,
  KpiTemplate,
  Position,
  Rank,
  Role,
  RoleAssignment,
  ScoreBand,
  Team
} from './types';

export const branches: Branch[] = [
{ id: 'b-1', name: '1CNG', code: '1CNG' },
{ id: 'b-2', name: 'BackBone / IPBB', code: 'IPBB' }];

export const teams: Team[] = [
{ id: 't-1', name: 'Sales', branchId: 'b-1' },
{ id: 't-2', name: 'System', branchId: 'b-1' },
{ id: 't-3', name: 'People & Culture', branchId: 'b-1' },
{ id: 't-4', name: 'Network_1CNG', branchId: 'b-1' },
{ id: 't-5', name: 'Network_IPBB', branchId: 'b-2' },
{ id: 't-6', name: 'Management Office', branchId: 'b-1' }];

export const ranks: Rank[] = [
{ id: 'rk-1', name: 'Rank 1', level: 1 },
{ id: 'rk-2', name: 'Rank 2', level: 2 }];

export const positions: Position[] = [
{ id: 'p-1', title: 'System Engineer' },
{ id: 'p-2', title: 'Network Engineer' },
{ id: 'p-3', title: 'Analyst' },
{ id: 'p-4', title: 'Account Executive' },
{ id: 'p-5', title: 'Support Specialist' },
{ id: 'p-6', title: 'Project Manager' },
{ id: 'p-7', title: 'HR Officer' },
{ id: 'p-8', title: 'Director' }];

function staff(
n: number,
firstName: string,
lastName: string,
positionId: string,
rankId: string,
teamId: string,
hireDate: string,
contractEndDate: string | null,
extra: Partial<Employee> = {})
: Employee {
  return {
    id: `e-${n}`,
    employeeCode: `OCNG-${String(1000 + n)}`,
    firstName,
    lastName,
    email: `${firstName}.${lastName}@1cloudng.com`.toLowerCase(),
    positionId,
    rankId,
    teamId,
    branchId: teams.find((team) => team.id === teamId)?.branchId ?? null,
    hireDate,
    contractEndDate,
    status: 'active',
    external: false,
    ...extra
  };
}

export const employees: Employee[] = [
staff(1, 'Khin', 'Khin', 'p-7', 'rk-2', 't-3', '2019-03-04', '2028-03-04'),
staff(2, 'Kyaw', 'Zin', 'p-7', 'rk-1', 't-3', '2022-08-15', '2027-08-15'),
staff(3, 'Min', 'Thant', 'p-6', 'rk-2', 't-6', '2018-11-01', '2028-11-01'),
staff(4, 'Hnin', 'Wai', 'p-6', 'rk-2', 't-6', '2020-02-17', '2027-02-17'),
staff(5, 'Aye', 'Chan', 'p-4', 'rk-2', 't-1', '2019-06-10', '2027-06-10'),
staff(6, 'Su', 'Myat', 'p-4', 'rk-1', 't-1', '2021-01-11', '2027-01-11'),
staff(7, 'Htet', 'Naing', 'p-4', 'rk-1', 't-1', '2022-05-02', '2027-05-02'),
staff(8, 'Ei', 'Phyu', 'p-3', 'rk-1', 't-1', '2025-02-03', '2027-02-03'),
staff(9, 'Wai', 'Yan', 'p-4', 'rk-1', 't-1', '2023-09-18', '2027-09-18'),
staff(10, 'Zaw', 'Lin', 'p-1', 'rk-2', 't-2', '2018-07-23', '2027-07-23'),
staff(11, 'Nay', 'Htun', 'p-1', 'rk-2', 't-2', '2019-10-07', '2027-10-07'),
staff(12, 'May', 'Thu', 'p-1', 'rk-1', 't-2', '2022-03-14', '2027-03-14'),
staff(13, 'Phyo', 'Ko', 'p-1', 'rk-1', 't-2', '2023-11-20', '2027-11-20'),
staff(14, 'Yamin', 'Soe', 'p-3', 'rk-1', 't-2', '2025-08-04', '2028-08-04'),
staff(15, 'Thura', 'Win', 'p-2', 'rk-2', 't-4', '2017-04-03', '2027-04-03'),
staff(16, 'Kaung', 'Sett', 'p-2', 'rk-2', 't-4', '2020-09-21', '2027-09-21'),
staff(17, 'Moe', 'Pwint', 'p-2', 'rk-1', 't-4', '2023-06-05', '2027-06-05'),
staff(18, 'Lin', 'Latt', 'p-5', 'rk-1', 't-4', '2024-10-14', '2027-10-14'),
staff(19, 'Soe', 'Moe', 'p-2', 'rk-2', 't-5', '2018-01-15', '2027-01-15'),
staff(20, 'Ye', 'Yint', 'p-2', 'rk-2', 't-5', '2019-12-02', '2027-12-02'),
staff(21, 'Cho', 'Zin', 'p-2', 'rk-1', 't-5', '2022-07-25', '2027-07-25'),
staff(22, 'Pyae', 'Sone', 'p-2', 'rk-1', 't-5', '2024-04-08', '2027-04-08', { status: 'inactive' }),
staff(23, 'Khin', 'Maung', 'p-8', 'rk-2', 't-6', '2016-05-09', '2027-05-09'),
{
  id: 'e-24',
  employeeCode: 'EXT-0001',
  firstName: 'Daniel',
  lastName: 'Tan',
  email: 'daniel.tan@client.example',
  positionId: null,
  rankId: null,
  teamId: null,
  branchId: null,
  hireDate: '2025-01-01',
  contractEndDate: null,
  status: 'active',
  external: true
}];

export const roles: Role[] = [
{
  id: 'r-tl',
  name: 'Team Lead',
  description: 'Scores assigned KPI criteria for employees.',
  scope: 'team',
  leadsTeam: true,
  evaluatorGroup: 'team_lead',
  capabilities: ['score']
},
{
  id: 'r-pm',
  name: 'Project Manager',
  description: 'Scores assigned KPI criteria and oversees assigned departments.',
  scope: 'team',
  leadsTeam: false,
  evaluatorGroup: 'pm',
  capabilities: ['score']
},
{
  id: 'r-hr',
  name: 'HR Admin',
  description: 'Scores assigned criteria, manages setup and performs audited corrections.',
  scope: 'global',
  leadsTeam: false,
  evaluatorGroup: 'hr',
  capabilities: ['score', 'edit_others', 'view_reports', 'manage']
},
{
  id: 'r-mgmt',
  name: 'Management',
  description: 'Reviews completed evaluations and gives final approval.',
  scope: 'global',
  leadsTeam: false,
  evaluatorGroup: null,
  capabilities: ['view_reports', 'approve']
},
{
  id: 'r-eng',
  name: 'Engineer',
  description: 'Employee account with access to their own approved results.',
  scope: 'team',
  leadsTeam: false,
  evaluatorGroup: null,
  capabilities: []
}];

export const assignments: RoleAssignment[] = [
{ id: 'ra-1', employeeId: 'e-1', roleId: 'r-hr', teamId: null },
{ id: 'ra-2', employeeId: 'e-2', roleId: 'r-hr', teamId: null },
{ id: 'ra-3', employeeId: 'e-3', roleId: 'r-pm', teamId: 't-1' },
{ id: 'ra-4', employeeId: 'e-3', roleId: 'r-pm', teamId: 't-2' },
{ id: 'ra-5', employeeId: 'e-4', roleId: 'r-pm', teamId: 't-4' },
{ id: 'ra-6', employeeId: 'e-4', roleId: 'r-pm', teamId: 't-5' },
{ id: 'ra-7', employeeId: 'e-5', roleId: 'r-tl', teamId: 't-1' },
{ id: 'ra-8', employeeId: 'e-10', roleId: 'r-tl', teamId: 't-2' },
{ id: 'ra-9', employeeId: 'e-15', roleId: 'r-tl', teamId: 't-4' },
{ id: 'ra-10', employeeId: 'e-19', roleId: 'r-tl', teamId: 't-5' },
{ id: 'ra-11', employeeId: 'e-23', roleId: 'r-mgmt', teamId: null },
...employees.
filter((employee) => !employee.external && !['e-1', 'e-2', 'e-3', 'e-4', 'e-5', 'e-10', 'e-15', 'e-19', 'e-23'].includes(employee.id)).
map((employee) => ({ id: `ra-eng-${employee.id}`, employeeId: employee.id, roleId: 'r-eng', teamId: employee.teamId }))];

export const cycles: EvaluationCycle[] = [
{ id: 'cy-2025h1', name: 'H1 2025', half: 'H1', year: 2025, startDate: '2025-01-01', endDate: '2025-06-30', evaluationStartDate: '2025-07-01', submissionDeadline: '2025-07-07', status: 'closed', closedAt: '2025-07-10T04:00:00Z' },
{ id: 'cy-2025h2', name: 'H2 2025', half: 'H2', year: 2025, startDate: '2025-07-01', endDate: '2025-12-31', evaluationStartDate: '2026-01-01', submissionDeadline: '2026-01-07', status: 'closed', closedAt: '2026-01-12T04:00:00Z' },
{ id: 'cy-2026h1', name: 'H1 2026', half: 'H1', year: 2026, startDate: '2026-01-01', endDate: '2026-06-30', evaluationStartDate: '2026-07-01', submissionDeadline: '2026-07-07', status: 'closed', closedAt: '2026-07-09T04:00:00Z' },
{ id: 'cy-2026h2', name: 'H2 2026', half: 'H2', year: 2026, startDate: '2026-07-01', endDate: '2026-12-31', evaluationStartDate: '2026-11-01', submissionDeadline: '2026-12-31', status: 'active' },
{ id: 'cy-2027h1', name: 'H1 2027', half: 'H1', year: 2027, startDate: '2027-01-01', endDate: '2027-06-30', evaluationStartDate: '2027-07-01', submissionDeadline: '2027-07-07', status: 'draft' }];

export const bands: ScoreBand[] = [
{ id: 'sb-1', label: 'Unsatisfactory', minScore: 0, maxScore: 59, tone: 'danger', benefit: null, kpiBonus: false, salaryIncrease: false, promotion: false },
{ id: 'sb-2', label: 'Needs Improvement', minScore: 60, maxScore: 69, tone: 'warning', benefit: null, kpiBonus: true, salaryIncrease: false, promotion: false },
{ id: 'sb-3', label: 'Meets Expectations', minScore: 70, maxScore: 79, tone: 'neutral', benefit: null, kpiBonus: true, salaryIncrease: false, promotion: false },
{ id: 'sb-4', label: 'Exceeds Expectations', minScore: 80, maxScore: 89, tone: 'info', benefit: 'Excellence Allowance', kpiBonus: true, salaryIncrease: true, promotion: true },
{ id: 'sb-5', label: 'Excellent', minScore: 90, maxScore: 100, tone: 'positive', benefit: 'Excellence Allowance', kpiBonus: true, salaryIncrease: true, promotion: true }];

export const criteria: KpiCriterion[] = [
{ id: 'c-tech', name: 'Technical Knowledge', description: 'Role-specific knowledge and correct application of skills.', status: 'active' },
{ id: 'c-problem', name: 'Problem Solving', description: 'Identifies issues, analyses options and resolves work problems.', status: 'active' },
{ id: 'c-quality', name: 'Work Quality', description: 'Accuracy, completeness and reliability of delivered work.', status: 'active' },
{ id: 'c-communication', name: 'Communication', description: 'Clear, timely and professional communication.', status: 'active' },
{ id: 'c-teamwork', name: 'Teamwork', description: 'Collaboration and support across the team and company.', status: 'active' },
{ id: 'c-time', name: 'Time Management', description: 'Plans work, meets deadlines and manages priorities.', status: 'inactive' }];

const activeCriteria = criteria.filter((criterion) => criterion.status === 'active');

export const templates: KpiTemplate[] = cycles.flatMap((cycle) =>
positions.flatMap((position) =>
ranks.map((rank) => ({
  id: `tpl-${cycle.id}-${position.id}-${rank.id}`,
  name: `${position.title} · ${rank.name} · ${cycle.name}`,
  cycleId: cycle.id,
  positionId: position.id,
  rankId: rank.id,
  status: cycle.status === 'closed' ? 'archived' : 'active',
  items: [
  { criterionId: 'c-tech', maxMarks: 20 },
  { criterionId: 'c-problem', maxMarks: 20 },
  { criterionId: 'c-quality', maxMarks: 30 },
  { criterionId: 'c-communication', maxMarks: 30 }]
}))
)
);

function evaluatorFor(group: EvaluatorGroup, employee: Employee) {
  if (group === 'hr') return employee.id === 'e-1' ? 'e-2' : 'e-1';
  if (group === 'pm') return employee.teamId === 't-4' || employee.teamId === 't-5' ? 'e-4' : 'e-3';
  if (employee.teamId === 't-2') return 'e-10';
  if (employee.teamId === 't-4') return 'e-15';
  if (employee.teamId === 't-5') return 'e-19';
  return 'e-5';
}

function hash(text: string) {
  let h = 7;
  for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) % 99991;
  return h;
}

function snapshotCriterion(
evaluationId: string,
employee: Employee,
criterionIndex: number,
criterion: KpiCriterion,
maxMarks: number,
score: number | null,
submitted: boolean,
at: string)
: EmployeeKpiEvaluation['criteria'][number] {
  const group: EvaluatorGroup =
  criterionIndex < 2 ? 'team_lead' : criterionIndex === 2 ? 'pm' : 'hr';
  return {
    id: `ec-${evaluationId}-${criterionIndex}`,
    criterionId: criterion.id,
    name: criterion.name,
    description: criterion.description,
    maxMarks,
    evaluatorId: evaluatorFor(group, employee),
    evaluatorGroup: group,
    score,
    comment: score === null ? '' : `Consistent performance in ${criterion.name.toLowerCase()} during this period.`,
    status: submitted ? 'submitted' : 'pending',
    submittedAt: submitted ? at : null,
    lastModified: at,
    revisions: []
  };
}

function buildEvaluation(cycle: EvaluationCycle, employee: Employee): EmployeeKpiEvaluation | null {
  const template = templates.find(
    (item) => item.cycleId === cycle.id && item.positionId === employee.positionId && item.rankId === employee.rankId
  );
  if (!template || !eligibleForCycle(employee, cycle)) return null;
  const id = `ke-${cycle.id}-${employee.id}`;
  const closed = cycle.status === 'closed';
  const at = closed ? cycle.closedAt ?? cycle.endDate : cycle.startDate;
  const criteriaSnapshots = template.items.map((item, index) => {
    const criterion = criteria.find((c) => c.id === item.criterionId) ?? activeCriteria[index];
    const base = 62 + hash(`${cycle.id}:${employee.id}:${item.criterionId}`) % 31;
    const score = closed ? Math.max(35, Math.min(item.maxMarks, Math.round(item.maxMarks * base / 100))) : null;
    return snapshotCriterion(id, employee, index, criterion, item.maxMarks, score, closed, at);
  });
  const totalMarks = criteriaSnapshots.reduce((sum, criterion) => sum + criterion.maxMarks, 0);
  const marks = closed ? criteriaSnapshots.reduce((sum, criterion) => sum + (criterion.score ?? 0), 0) : null;
  const finalScore = marks === null ? null : Math.round(marks / totalMarks * 1000) / 10;
  const band = bandFor(bands, finalScore);
  return {
    id,
    cycleId: cycle.id,
    employeeId: employee.id,
    templateId: template.id,
    templateName: template.name,
    employeeCode: employee.employeeCode,
    employeeName: `${employee.firstName} ${employee.lastName}`,
    branchId: employee.branchId,
    branchName: branches.find((branch) => branch.id === employee.branchId)?.name ?? '',
    teamId: employee.teamId,
    teamName: teams.find((team) => team.id === employee.teamId)?.name ?? '',
    positionId: employee.positionId,
    positionTitle: positions.find((position) => position.id === employee.positionId)?.title ?? '',
    rankId: employee.rankId,
    rankName: ranks.find((rank) => rank.id === employee.rankId)?.name ?? '',
    status: closed ? 'closed' : 'ready',
    criteria: criteriaSnapshots,
    totalMarks,
    finalMarks: marks,
    finalScore,
    bandId: band?.id ?? null,
    discretionaryBonus: null,
    approvedById: closed ? 'e-23' : null,
    approvedAt: closed ? at : null,
    createdAt: cycle.startDate,
    updatedAt: at
  };
}

export const kpiEvaluations: EmployeeKpiEvaluation[] = cycles.flatMap((cycle) =>
employees.flatMap((employee) => {
  const evaluation = buildEvaluation(cycle, employee);
  return evaluation ? [evaluation] : [];
})
);

export const auditLogs: AuditLog[] = [
{ id: 'al-1', at: '2026-11-18T05:02:55Z', actorId: 'e-1', action: 'Assigned evaluators', module: 'Evaluation setup', entity: 'H2 2026', severity: 'info' },
{ id: 'al-2', at: '2026-11-03T04:15:48Z', actorId: 'e-2', action: 'Imported employees', module: 'Employees', entity: '2 records', severity: 'info' },
{ id: 'al-3', at: '2026-10-14T09:07:33Z', actorId: 'e-1', action: 'Deactivated employee', module: 'Employees', entity: 'Pyae Sone (OCNG-1022)', severity: 'warning' },
{ id: 'al-4', at: '2026-07-09T04:00:00Z', actorId: 'e-23', action: 'Approved evaluations', module: 'Management review', entity: 'H1 2026', severity: 'critical' },
{ id: 'al-5', at: '2026-07-01T01:00:00Z', actorId: 'e-1', action: 'Activated cycle', module: 'Cycles', entity: 'H2 2026', severity: 'info' },
{ id: 'al-6', at: '2026-06-28T07:44:02Z', actorId: 'e-1', action: 'Updated score band', module: 'Score bands', entity: 'Exceeds Expectations · 80–89', severity: 'warning' }];

export const notifications: AppNotification[] = [
{ id: 'n-1', type: 'reminder', title: 'Evaluations due soon', body: 'H2 2026 submissions are due by 31 Dec 2026. Please finish your assigned criteria.', at: '2026-11-25T02:00:00Z', read: false, employeeId: null },
{ id: 'n-2', type: 'cycle', title: 'H2 2026 is open for scoring', body: 'Assigned KPI criteria can now be scored and submitted.', at: '2026-11-01T01:00:00Z', read: true, employeeId: null },
{ id: 'n-3', type: 'result', title: 'H1 2026 results published', body: 'Your approved KPI result for H1 2026 is available under My Results.', at: '2026-07-09T04:00:00Z', read: true, employeeId: null }];
