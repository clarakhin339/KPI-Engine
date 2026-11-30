export type ID = string;

export type Tone = 'positive' | 'warning' | 'danger' | 'info' | 'neutral';

/* ------------------------------------------------------------------ */
/* Organization                                                        */
/* ------------------------------------------------------------------ */

export interface Branch {
  id: ID;
  name: string;
  code: string;
}

export interface Team {
  id: ID;
  name: string;
  branchId: ID;
}

export interface Rank {
  id: ID;
  name: string;
  level: number;
}

export interface Position {
  id: ID;
  title: string;
}

export type EmployeeStatus = 'active' | 'inactive';

export interface Employee {
  id: ID;
  employeeCode: string;
  firstName: string;
  lastName: string;
  email: string;
  positionId: ID | null;
  rankId: ID | null;
  branchId: ID | null;
  teamId: ID | null;
  hireDate: string;
  contractEndDate: string | null;
  status: EmployeeStatus;
  external: boolean;
}

/* ------------------------------------------------------------------ */
/* Roles                                                               */
/* ------------------------------------------------------------------ */

export type EvaluatorGroup = 'team_lead' | 'pm' | 'hr';

export type Capability =
'score' |
'score_team_lead' |
'edit_own' |
'edit_others' |
'view_reports' |
'manage' |
'approve';

export type RoleScope = 'team' | 'global';

export interface Role {
  id: ID;
  name: string;
  description: string;
  scope: RoleScope;
  leadsTeam: boolean;
  evaluatorGroup: EvaluatorGroup | null;
  capabilities: Capability[];
}

export interface RoleAssignment {
  id: ID;
  employeeId: ID;
  roleId: ID;
  teamId: ID | null;
}

/* ------------------------------------------------------------------ */
/* Evaluation periods                                                  */
/* ------------------------------------------------------------------ */

export type CycleStatus = 'draft' | 'active' | 'closed';

export interface EvaluationCycle {
  id: ID;
  name: string;
  half: 'H1' | 'H2';
  year: number;
  startDate: string;
  endDate: string;
  evaluationStartDate: string;
  submissionDeadline: string;
  status: CycleStatus;
  closedAt?: string;
}

/* ------------------------------------------------------------------ */
/* KPI setup and evaluation                                            */
/* ------------------------------------------------------------------ */

export type KpiCriterionStatus = 'active' | 'inactive';

export interface KpiCriterion {
  id: ID;
  name: string;
  description: string;
  status: KpiCriterionStatus;
}

export type KpiTemplateStatus = 'draft' | 'active' | 'archived';

export interface KpiTemplateCriterion {
  criterionId: ID;
  maxMarks: number;
}

export interface KpiTemplate {
  id: ID;
  name: string;
  cycleId: ID;
  positionId: ID;
  rankId: ID;
  status: KpiTemplateStatus;
  items: KpiTemplateCriterion[];
}

export type EvaluatorSubmissionStatus = 'pending' | 'in-progress' | 'submitted';

export type ScoreRevisionActor = 'hr_admin' | 'management';

export interface ScoreRevision {
  id: ID;
  at: string;
  actorId: ID;
  actorKind: ScoreRevisionActor;
  oldScore: number | null;
  newScore: number;
  reason: string;
}

export interface KpiEvaluationCriterion {
  id: ID;
  criterionId: ID;
  name: string;
  description: string;
  maxMarks: number;
  evaluatorId: ID;
  evaluatorGroup: EvaluatorGroup;
  score: number | null;
  comment: string;
  status: EvaluatorSubmissionStatus;
  submittedAt: string | null;
  lastModified: string;
  revisions: ScoreRevision[];
}

export type KpiEvaluationStatus =
'draft' |
'ready' |
'in-progress' |
'all-completed' |
'management-review' |
'approved' |
'closed';

export interface EmployeeKpiEvaluation {
  id: ID;
  cycleId: ID;
  employeeId: ID;
  templateId: ID;
  templateName: string;
  employeeCode: string;
  employeeName: string;
  branchId: ID | null;
  branchName: string;
  teamId: ID | null;
  teamName: string;
  positionId: ID | null;
  positionTitle: string;
  rankId: ID | null;
  rankName: string;
  status: KpiEvaluationStatus;
  criteria: KpiEvaluationCriterion[];
  totalMarks: number;
  finalMarks: number | null;
  finalScore: number | null;
  bandId: ID | null;
  discretionaryBonus: number | null;
  approvedById: ID | null;
  approvedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ScoreBand {
  id: ID;
  label: string;
  minScore: number;
  maxScore: number;
  tone: Tone;
  benefit: string | null;
  kpiBonus: boolean;
  salaryIncrease: boolean;
  promotion: boolean;
}

/* ------------------------------------------------------------------ */
/* Platform                                                            */
/* ------------------------------------------------------------------ */

export interface AuditLog {
  id: ID;
  at: string;
  actorId: ID;
  action: string;
  module: string;
  entity: string;
  severity: 'info' | 'warning' | 'critical';
}

export interface AppNotification {
  id: ID;
  type: 'cycle' | 'reminder' | 'result' | 'contract' | 'system';
  title: string;
  body: string;
  at: string;
  read: boolean;
  employeeId: ID | null;
}
