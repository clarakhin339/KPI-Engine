import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  allRequiredSubmitted,
  criteriaForEvaluator,
  withValidEvaluators,
  eligibleForCycle,
  finalMarks,
  nextEvaluationStatus,
  scorePercentage,
  totalTemplateMarks
} from './kpi';
import * as seed from './mockData';
import { canBeEvaluated, canEvaluate, hasCapability, type AccessData } from './permissions';
import { bandFor, isValidScore } from './scoring';
import type {
  AppNotification,
  AuditLog,
  Branch,
  Capability,
  Employee,
  EmployeeKpiEvaluation,
  EvaluationCycle,
  ID,
  KpiCriterion,
  KpiEvaluationCriterion,
  KpiTemplate,
  Position,
  Rank,
  RoleAssignment,
  ScoreBand,
  ScoreRevisionActor,
  Team
} from './types';
import { fullName, uid } from './utils';

interface Toast {
  id: string;
  title: string;
  description?: string;
  tone: 'default' | 'success' | 'danger';
}

interface Branding {
  companyName: string;
  productName: string;
  locale: string;
  timezone: string;
  dateFormat: string;
}

type Theme = 'light' | 'dark';

interface PersistedData {
  branches: Branch[];
  teams: Team[];
  ranks: Rank[];
  positions: Position[];
  employees: Employee[];
  assignments: RoleAssignment[];
  cycles: EvaluationCycle[];
  criteria: KpiCriterion[];
  templates: KpiTemplate[];
  kpiEvaluations: EmployeeKpiEvaluation[];
  bands: ScoreBand[];
  auditLogs: AuditLog[];
  notifications: AppNotification[];
  branding: Branding;
  theme: Theme;
}

export interface EvaluationSetupInput {
  cycleId: ID;
  employeeId: ID;
  templateId: ID;
  evaluatorByCriterionId: Record<ID, ID>;
}

export interface CriterionScoreInput {
  criterionId: ID;
  score: number;
  comment: string;
}

const STORAGE_KEY = 'kpi-engine:data:v2';
const STORAGE_VERSION = 2;

function seedData(): PersistedData {
  return {
    branches: seed.branches,
    teams: seed.teams,
    ranks: seed.ranks,
    positions: seed.positions,
    employees: seed.employees,
    assignments: seed.assignments,
    cycles: seed.cycles,
    criteria: seed.criteria,
    templates: seed.templates,
    kpiEvaluations: withValidEvaluators(seed.kpiEvaluations, { employees: seed.employees, assignments: seed.assignments }),
    bands: seed.bands,
    auditLogs: seed.auditLogs,
    notifications: seed.notifications,
    branding: {
      companyName: 'One Cloud Next Gen',
      productName: 'KPI Engine',
      locale: 'en-GB',
      timezone: 'Asia/Yangon',
      dateFormat: 'DD MMM YYYY'
    },
    theme: 'light'
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function savedArray<T>(value: unknown, fallback: T[]): T[] {
  return Array.isArray(value) ? value as T[] : fallback;
}

const CURRENT_CAPABILITIES: Capability[] = ['view_reports', 'manage', 'approve'];

interface LegacyRole {
  id: string;
  capabilities?: string[];
}

interface LegacyAssignment {
  id: string;
  employeeId: string;
  roleId?: string;
  capabilities?: string[];
  teamId: string | null;
}

function migrateAssignment(assignment: LegacyAssignment, legacyRoles: LegacyRole[]): RoleAssignment {
  const source = Array.isArray(assignment.capabilities) ?
  assignment.capabilities :
  legacyRoles.find((role) => role.id === assignment.roleId)?.capabilities ?? [];
  return {
    id: assignment.id,
    employeeId: assignment.employeeId,
    capabilities: source.filter((cap): cap is Capability => (CURRENT_CAPABILITIES as string[]).includes(cap)),
    teamId: assignment.teamId
  };
}

function loadInitialData(): PersistedData {
  const fallback = seedData();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const envelope: unknown = JSON.parse(raw);
    if (!isRecord(envelope) || envelope.version !== STORAGE_VERSION || !isRecord(envelope.data)) {
      return fallback;
    }
    const data = envelope.data;
    const employees = savedArray(data.employees, fallback.employees);
    const assignments = savedArray<LegacyAssignment>(data.assignments, fallback.assignments).map(
      (assignment) => migrateAssignment(assignment, savedArray<LegacyRole>(data.roles, []))
    );
    return {
      branches: savedArray(data.branches, fallback.branches),
      teams: savedArray(data.teams, fallback.teams),
      ranks: savedArray(data.ranks, fallback.ranks),
      positions: savedArray(data.positions, fallback.positions),
      employees,
      assignments,
      cycles: savedArray(data.cycles, fallback.cycles),
      criteria: savedArray(data.criteria, fallback.criteria),
      templates: savedArray(data.templates, fallback.templates),
      kpiEvaluations: withValidEvaluators(savedArray(data.kpiEvaluations, fallback.kpiEvaluations), { employees, assignments }),
      bands: savedArray(data.bands, fallback.bands),
      auditLogs: savedArray(data.auditLogs, fallback.auditLogs),
      notifications: savedArray(data.notifications, fallback.notifications),
      branding: isRecord(data.branding) ? { ...fallback.branding, ...data.branding } as Branding : fallback.branding,
      theme: data.theme === 'light' || data.theme === 'dark' ? data.theme : fallback.theme
    };
  } catch (error) {
    console.warn('Unable to load saved KPI Engine data.', error);
    return fallback;
  }
}

type Setter<T> = React.Dispatch<React.SetStateAction<T>>;

interface AppState {
  authenticated: boolean;
  me: Employee;
  login: (email: string) => boolean;
  logout: () => void;
  viewAs: (employeeId: ID) => void;

  theme: Theme;
  toggleTheme: () => void;

  branches: Branch[];
  teams: Team[];
  ranks: Rank[];
  positions: Position[];
  employees: Employee[];
  assignments: RoleAssignment[];
  cycles: EvaluationCycle[];
  criteria: KpiCriterion[];
  templates: KpiTemplate[];
  kpiEvaluations: EmployeeKpiEvaluation[];
  bands: ScoreBand[];
  auditLogs: AuditLog[];
  notifications: AppNotification[];
  branding: Branding;

  setBranches: Setter<Branch[]>;
  setTeams: Setter<Team[]>;
  setRanks: Setter<Rank[]>;
  setPositions: Setter<Position[]>;
  setEmployees: Setter<Employee[]>;
  setAssignments: Setter<RoleAssignment[]>;
  setCriteria: Setter<KpiCriterion[]>;
  setTemplates: Setter<KpiTemplate[]>;
  setBands: Setter<ScoreBand[]>;
  setBranding: Setter<Branding>;

  access: AccessData;
  can: (capability: Capability) => boolean;
  activeCycle: EvaluationCycle | undefined;
  myKpiEvaluations: EmployeeKpiEvaluation[];

  assignEvaluation: (input: EvaluationSetupInput) => string | null;
  removeEvaluation: (evaluationId: ID) => string | null;
  saveEvaluatorWork: (evaluationId: ID, inputs: CriterionScoreInput[], submit: boolean) => string | null;
  correctCriterionScore: (evaluationId: ID, criterionId: ID, score: number, comment: string, reason: string) => string | null;
  startManagementReview: (evaluationId: ID) => string | null;
  approveEvaluation: (evaluationId: ID, discretionaryBonus: number | null) => string | null;
  returnEvaluation: (evaluationId: ID, reason: string) => string | null;
  createCycle: (half: 'H1' | 'H2', year: number, evaluationStartDate: string, submissionDeadline: string) => string | null;
  activateCycle: (cycleId: ID) => string | null;
  closeCycle: (cycleId: ID) => string | null;
  employeeEligible: (employee: Employee, cycle: EvaluationCycle) => boolean;

  updateMyProfile: (input: {firstName: string;lastName: string;email: string;}) => string | null;
  setTwoFactor: (enabled: boolean, recoveryCodes?: string[], secret?: string) => void;
  updateRecoveryCodes: (codes: string[]) => void;

  notify: (n: Pick<AppNotification, 'type' | 'title' | 'body' | 'employeeId'>) => void;
  markNotificationsRead: () => void;
  logAction: (action: string, module: string, entity: string, severity?: AuditLog['severity']) => void;
  resetData: () => void;

  employeeById: (id: ID | null | undefined) => Employee | undefined;
  nameOf: (id: ID | null | undefined) => string;
  teamById: (id: ID | null | undefined) => Team | undefined;
  branchById: (id: ID | null | undefined) => Branch | undefined;
  rankById: (id: ID | null | undefined) => Rank | undefined;
  positionById: (id: ID | null | undefined) => Position | undefined;
  bandById: (id: ID | null | undefined) => ScoreBand | undefined;
  evaluationById: (id: ID | null | undefined) => EmployeeKpiEvaluation | undefined;
  criterionById: (id: ID | null | undefined) => KpiCriterion | undefined;
  templateById: (id: ID | null | undefined) => KpiTemplate | undefined;

  toasts: Toast[];
  pushToast: (t: Omit<Toast, 'id'>) => void;
  dismissToast: (id: string) => void;
}

const AppContext = createContext<AppState | null>(null);

export function AppProvider({ children }: {children: React.ReactNode;}) {
  const [initialData] = useState<PersistedData>(loadInitialData);
  const [authenticated, setAuthenticated] = useState(false);
  const [currentUserId, setCurrentUserId] = useState('e-1');
  const [theme, setTheme] = useState<Theme>(initialData.theme);
  const [branches, setBranches] = useState(initialData.branches);
  const [teams, setTeams] = useState(initialData.teams);
  const [ranks, setRanks] = useState(initialData.ranks);
  const [positions, setPositions] = useState(initialData.positions);
  const [employees, setEmployees] = useState(initialData.employees);
  const [assignments, setAssignments] = useState(initialData.assignments);
  const [cycles, setCycles] = useState(initialData.cycles);
  const [criteria, setCriteria] = useState(initialData.criteria);
  const [templates, setTemplates] = useState(initialData.templates);
  const [storedEvaluations, setKpiEvaluations] = useState(initialData.kpiEvaluations);
  const [bands, setBands] = useState(initialData.bands);
  const [auditLogs, setAuditLogs] = useState(initialData.auditLogs);
  const [allNotifications, setNotifications] = useState(initialData.notifications);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [branding, setBranding] = useState(initialData.branding);

  const me = employees.find((employee) => employee.id === currentUserId) ?? employees[0];
  const access: AccessData = { employees, assignments };
  const kpiEvaluations = useMemo(
    () => storedEvaluations.filter((evaluation) => canBeEvaluated({ employees, assignments }, evaluation.employeeId)),
    [storedEvaluations, employees, assignments]
  );
  const activeCycle = cycles.find((cycle) => cycle.status === 'active');
  const can = (capability: Capability) => hasCapability(access, me.id, capability);
  const employeeById = (id: ID | null | undefined) => employees.find((employee) => employee.id === id);
  const nameOf = (id: ID | null | undefined) => fullName(employeeById(id));
  const evaluationById = (id: ID | null | undefined) => kpiEvaluations.find((evaluation) => evaluation.id === id);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  useEffect(() => {
    const data: PersistedData = {
      branches,
      teams,
      ranks,
      positions,
      employees,
      assignments,
      cycles,
      criteria,
      templates,
      kpiEvaluations: storedEvaluations,
      bands,
      auditLogs,
      notifications: allNotifications,
      branding,
      theme
    };
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: STORAGE_VERSION, data }));
    } catch (error) {
      console.warn('Unable to save KPI Engine data to localStorage.', error);
    }
  }, [
    branches,
    teams,
    ranks,
    positions,
    employees,
    assignments,
    cycles,
    criteria,
    templates,
    storedEvaluations,
    bands,
    auditLogs,
    allNotifications,
    branding,
    theme
  ]);

  useEffect(() => {
    const today = new Date();
    const hrIds = employees.
    filter((employee) => hasCapability(access, employee.id, 'manage')).
    map((employee) => employee.id);
    const missing = employees.flatMap((employee) => {
      if (!employee.contractEndDate || employee.external) return [];
      const end = new Date(`${employee.contractEndDate}T00:00:00Z`);
      const days = Math.ceil((end.getTime() - today.getTime()) / 86400000);
      if (days < 0 || days > 120) return [];
      return hrIds.map((hrId) => ({
        id: `contract-${employee.id}-${hrId}-${employee.contractEndDate}`,
        type: 'contract' as const,
        title: `Contract expiry reminder · ${fullName(employee)}`,
        body: `${employee.employeeCode}'s contract ends on ${employee.contractEndDate} (${days} day${days === 1 ? '' : 's'} remaining).`,
        at: new Date().toISOString(),
        read: false,
        employeeId: hrId
      }));
    }).filter((notification) => !allNotifications.some((existing) => existing.id === notification.id));
    if (missing.length) setNotifications((prev) => [...missing, ...prev]);
  }, [employees, allNotifications, access]);

  const pushToast = useCallback((toast: Omit<Toast, 'id'>) => {
    const id = uid('toast');
    setToasts((prev) => [...prev, { ...toast, id }]);
    window.setTimeout(() => setToasts((prev) => prev.filter((x) => x.id !== id)), 4000);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
  }, []);

  const logAction: AppState['logAction'] = (action, module, entity, severity = 'info') => {
    setAuditLogs((prev) => [
    { id: uid('al'), at: new Date().toISOString(), actorId: me.id, action, module, entity, severity },
    ...prev]
    );
  };

  const notify: AppState['notify'] = (notification) => {
    setNotifications((prev) => [
    { ...notification, id: uid('n'), at: new Date().toISOString(), read: false },
    ...prev]
    );
  };

  const updateEvaluation = (evaluationId: ID, update: (evaluation: EmployeeKpiEvaluation) => EmployeeKpiEvaluation) => {
    setKpiEvaluations((prev) => prev.map((evaluation) => evaluation.id === evaluationId ? update(evaluation) : evaluation));
  };

  const assignEvaluation: AppState['assignEvaluation'] = (input) => {
    if (!can('manage')) return 'Only HR can set up evaluations.';
    const cycle = cycles.find((item) => item.id === input.cycleId);
    const employee = employeeById(input.employeeId);
    const template = templates.find((item) => item.id === input.templateId);
    if (!cycle || !employee || !template) return 'Choose a period, employee and template.';
    if (template.cycleId !== cycle.id) return 'The template belongs to a different period.';
    if (template.status !== 'active') return 'Choose an active KPI template.';
    if (!eligibleForCycle(employee, cycle)) {
      return `${fullName(employee)} does not meet the four-month eligibility rule for ${cycle.name}.`;
    }
    if (!canBeEvaluated(access, employee.id)) {
      return `${fullName(employee)} is a management approver and is not evaluated.`;
    }
    if (kpiEvaluations.some((evaluation) => evaluation.cycleId === cycle.id && evaluation.employeeId === employee.id)) {
      return `${fullName(employee)} already has an evaluation for ${cycle.name}.`;
    }
    const seenCriteria = new Set<string>();
    const now = new Date().toISOString();
    const snapshots: KpiEvaluationCriterion[] = [];
    for (const item of template.items) {
      const criterion = criteria.find((candidate) => candidate.id === item.criterionId);
      const evaluator = employeeById(input.evaluatorByCriterionId[item.criterionId]);
      if (!criterion) return 'The template contains an unknown criterion.';
      if (seenCriteria.has(criterion.id)) return 'A criterion cannot appear twice in one template.';
      seenCriteria.add(criterion.id);
      if (!evaluator) return `Choose an evaluator for ${criterion.name}.`;
      if (evaluator.id === employee.id) return `${fullName(employee)} cannot evaluate their own KPI.`;
      if (evaluator.external || evaluator.status !== 'active') {
        return `${fullName(evaluator)} cannot be assigned as an evaluator.`;
      }
      if (hasCapability(access, evaluator.id, 'approve')) {
        return `${fullName(evaluator)} is a management approver and cannot be assigned as an evaluator.`;
      }
      if (!canEvaluate(access, evaluator.id, employee.id)) {
        return `${fullName(employee)} is HR staff and can only be evaluated by another HR member.`;
      }
      snapshots.push({
        id: uid('ec'),
        criterionId: criterion.id,
        name: criterion.name,
        description: criterion.description,
        maxMarks: item.maxMarks,
        evaluatorId: evaluator.id,
        score: null,
        comment: '',
        status: 'pending',
        submittedAt: null,
        lastModified: now,
        revisions: []
      });
    }
    if (new Set(snapshots.map((criterion) => criterion.evaluatorId)).size < 2) {
      return 'Assign criteria to at least two different evaluators.';
    }
    const evaluation: EmployeeKpiEvaluation = {
      id: uid('ke'),
      cycleId: cycle.id,
      employeeId: employee.id,
      templateId: template.id,
      templateName: template.name,
      employeeCode: employee.employeeCode,
      employeeName: fullName(employee),
      branchId: employee.branchId,
      branchName: branches.find((branch) => branch.id === employee.branchId)?.name ?? '',
      teamId: employee.teamId,
      teamName: teams.find((team) => team.id === employee.teamId)?.name ?? '',
      positionId: employee.positionId,
      positionTitle: positions.find((position) => position.id === employee.positionId)?.title ?? '',
      rankId: employee.rankId,
      rankName: ranks.find((rank) => rank.id === employee.rankId)?.name ?? '',
      status: 'ready',
      criteria: snapshots,
      totalMarks: totalTemplateMarks(template.items),
      finalMarks: null,
      finalScore: null,
      bandId: null,
      discretionaryBonus: null,
      approvedById: null,
      approvedAt: null,
      createdAt: now,
      updatedAt: now
    };
    setKpiEvaluations((prev) => [evaluation, ...prev]);
    Array.from(new Set(snapshots.map((criterion) => criterion.evaluatorId))).forEach((evaluatorId) =>
    notify({
      type: 'cycle',
      title: `KPI evaluation assigned · ${cycle.name}`,
      body: `You have been assigned criterion scores for ${fullName(employee)}.`,
      employeeId: evaluatorId
    })
    );
    logAction('Assigned KPI evaluation', 'Evaluation setup', `${fullName(employee)} · ${cycle.name} · ${template.name}`, 'warning');
    return null;
  };

  const removeEvaluation: AppState['removeEvaluation'] = (evaluationId) => {
    if (!can('manage')) return 'Only HR can remove evaluation setup.';
    const evaluation = evaluationById(evaluationId);
    if (!evaluation) return 'Evaluation not found.';
    if (evaluation.criteria.some((criterion) => criterion.status !== 'pending')) {
      return 'Only an evaluation that has not started can be removed.';
    }
    setKpiEvaluations((prev) => prev.filter((evaluation) => evaluation.id !== evaluationId));
    logAction('Removed KPI evaluation', 'Evaluation setup', `${evaluation.employeeName} · ${evaluation.templateName}`, 'warning');
    return null;
  };

  const saveEvaluatorWork: AppState['saveEvaluatorWork'] = (evaluationId, inputs, submit) => {
    const evaluation = evaluationById(evaluationId);
    const cycle = cycles.find((item) => item.id === evaluation?.cycleId);
    if (!evaluation || !cycle) return 'Evaluation not found.';
    if (cycle.status !== 'active') return 'The evaluation period is not active.';
    if (evaluation.status === 'approved' || evaluation.status === 'closed') return 'This evaluation is already locked.';
    if (evaluation.employeeId === me.id) return 'You cannot score your own KPI evaluation.';
    if (!canEvaluate(access, me.id, evaluation.employeeId)) return 'You are not allowed to score this employee.';
    const mine = can('approve') ? [] : criteriaForEvaluator(evaluation, me.id);
    if (!mine.length) return 'No criteria are assigned to you for this employee.';
    const inputMap = new Map(inputs.map((input) => [input.criterionId, input]));
    const now = new Date().toISOString();
    for (const criterion of mine) {
      const input = inputMap.get(criterion.id) ?? { criterionId: criterion.id, score: criterion.score ?? NaN, comment: criterion.comment };
      if (submit && (!isValidScore(input.score, criterion.maxMarks) || !input.comment.trim())) {
        return `Enter a score from 0 to ${criterion.maxMarks} and a comment for ${criterion.name}.`;
      }
      if (!submit && input.score !== null && Number.isFinite(input.score) && !isValidScore(input.score, criterion.maxMarks)) {
        return `${criterion.name} must be between 0 and ${criterion.maxMarks}.`;
      }
    }
    const completesGate = submit && !allRequiredSubmitted(evaluation) &&
    evaluation.criteria.every(
      (criterion) => criterion.evaluatorId === me.id || criterion.status === 'submitted'
    );
    updateEvaluation(evaluationId, (current) => {
      const updated = {
        ...current,
        criteria: current.criteria.map((criterion) => {
          if (criterion.evaluatorId !== me.id) return criterion;
          const input = inputMap.get(criterion.id) ?? { criterionId: criterion.id, score: criterion.score ?? NaN, comment: criterion.comment };
          return {
            ...criterion,
            score: Number.isFinite(input.score) ? input.score : criterion.score,
            comment: input.comment.trim(),
            status: submit ? 'submitted' as const : 'in-progress' as const,
            submittedAt: submit ? now : criterion.submittedAt,
            lastModified: now
          };
        }),
        updatedAt: now
      };
      return { ...updated, status: nextEvaluationStatus(updated) };
    });
    if (completesGate) {
      employees.
      filter((employee) => hasCapability(access, employee.id, 'approve')).
      forEach((employee) => notify({
        type: 'reminder',
        title: 'KPI evaluation ready for Management Review',
        body: `All evaluators have submitted for ${evaluation.employeeName}.`,
        employeeId: employee.id
      }));
    }
    logAction(submit ? 'Submitted assigned KPI criteria' : 'Saved KPI draft', 'KPI evaluation', `${evaluation.employeeName} · ${evaluation.templateName}`);
    return null;
  };

  const correctCriterionScore: AppState['correctCriterionScore'] = (evaluationId, criterionId, score, comment, reason) => {
    const evaluation = evaluationById(evaluationId);
    const criterion = evaluation?.criteria.find((item) => item.id === criterionId);
    if (!evaluation || !criterion) return 'Criterion not found.';
    if (evaluation.status === 'approved' || evaluation.status === 'closed') return 'Approved evaluations are locked.';
    const actorKind: ScoreRevisionActor | null = can('manage') ? 'hr_admin' : can('approve') ? 'management' : null;
    if (!actorKind) return 'You are not allowed to correct this score.';
    if (criterion.status !== 'submitted') return 'Only a submitted criterion can be corrected.';
    if (actorKind === 'management' && evaluation.status !== 'all-completed' && evaluation.status !== 'management-review') {
      return 'Management can adjust scores only after all evaluator groups submit.';
    }
    if (!isValidScore(score, criterion.maxMarks)) return `Enter a score from 0 to ${criterion.maxMarks}.`;
    if (!reason.trim()) return 'A reason is required for a score correction.';
    const now = new Date().toISOString();
    updateEvaluation(evaluationId, (current) => ({
      ...current,
      criteria: current.criteria.map((item) => item.id === criterionId ? {
        ...item,
        score,
        comment: comment.trim(),
        lastModified: now,
        revisions: [
        { id: uid('rev'), at: now, actorId: me.id, actorKind, oldScore: item.score, newScore: score, reason: reason.trim() },
        ...item.revisions]
      } : item),
      updatedAt: now
    }));
    notify({
      type: 'reminder',
      title: actorKind === 'hr_admin' ? 'HR corrected a KPI score' : 'Management adjusted a KPI score',
      body: `${evaluation.employeeName} · ${criterion.name}: ${criterion.score ?? '—'} → ${score}. Reason: ${reason.trim()}`,
      employeeId: criterion.evaluatorId
    });
    logAction(
      actorKind === 'hr_admin' ? 'HR corrected KPI score' : 'Management adjusted KPI score',
      actorKind === 'hr_admin' ? 'HR oversight' : 'Management review',
      `${evaluation.employeeName} · ${criterion.name} · ${criterion.score ?? '—'} → ${score} · ${reason.trim()}`,
      'warning'
    );
    return null;
  };

  const startManagementReview: AppState['startManagementReview'] = (evaluationId) => {
    if (!can('approve')) return 'Only Management can start review.';
    const evaluation = evaluationById(evaluationId);
    if (!evaluation) return 'Evaluation not found.';
    if (evaluation.status !== 'all-completed') return 'All evaluator groups must submit before Management Review.';
    updateEvaluation(evaluationId, (current) => ({ ...current, status: 'management-review', updatedAt: new Date().toISOString() }));
    logAction('Started Management Review', 'Management review', evaluation.employeeName);
    return null;
  };

  const approveEvaluation: AppState['approveEvaluation'] = (evaluationId, discretionaryBonus) => {
    if (!can('approve')) return 'Only Management can approve evaluations.';
    const evaluation = evaluationById(evaluationId);
    if (!evaluation) return 'Evaluation not found.';
    if (evaluation.status !== 'all-completed' && evaluation.status !== 'management-review') {
      return 'The evaluation is not ready for final approval.';
    }
    if (!allRequiredSubmitted(evaluation)) return 'All evaluators must submit before approval.';
    if (discretionaryBonus !== null && (!Number.isFinite(discretionaryBonus) || discretionaryBonus < 0)) {
      return 'Enter a valid additional bonus amount.';
    }
    const marks = finalMarks(evaluation);
    const finalScore = scorePercentage(marks, evaluation.totalMarks);
    const band = bandFor(bands, finalScore);
    const now = new Date().toISOString();
    updateEvaluation(evaluationId, (current) => ({
      ...current,
      status: 'approved',
      finalMarks: marks,
      finalScore,
      bandId: band?.id ?? null,
      discretionaryBonus,
      approvedById: me.id,
      approvedAt: now,
      updatedAt: now
    }));
    logAction('Approved KPI evaluation', 'Management review', `${evaluation.employeeName} · ${finalScore ?? '—'}`, 'critical');
    notify({
      type: 'result',
      title: `${evaluation.templateName} approved`,
      body: `${evaluation.employeeName}'s KPI result has received final approval.`,
      employeeId: evaluation.employeeId
    });
    return null;
  };

  const returnEvaluation: AppState['returnEvaluation'] = (evaluationId, reason) => {
    if (!can('approve')) return 'Only Management can return evaluations.';
    const evaluation = evaluationById(evaluationId);
    if (!evaluation) return 'Evaluation not found.';
    if (evaluation.status !== 'all-completed' && evaluation.status !== 'management-review') {
      return 'Only a completed evaluation can be returned for revision.';
    }
    if (!reason.trim()) return 'A reason is required to return an evaluation.';
    updateEvaluation(evaluationId, (current) => ({ ...current, status: 'in-progress', updatedAt: new Date().toISOString() }));
    const evaluatorIds = Array.from(new Set(evaluation.criteria.map((criterion) => criterion.evaluatorId)));
    evaluatorIds.forEach((evaluatorId) => notify({
      type: 'reminder',
      title: 'KPI evaluation returned for revision',
      body: `${evaluation.employeeName}'s evaluation was returned by Management. Reason: ${reason.trim()}`,
      employeeId: evaluatorId
    }));
    notify({
      type: 'reminder',
      title: 'KPI evaluation returned for revision',
      body: `Your KPI evaluation was returned by Management for revision. Reason: ${reason.trim()}`,
      employeeId: evaluation.employeeId
    });
    logAction('Returned KPI evaluation for revision', 'Management review', `${evaluation.employeeName} · ${reason.trim()}`, 'warning');
    return null;
  };

  const createCycle: AppState['createCycle'] = (half, year, evaluationStartDate, submissionDeadline) => {
    if (!can('manage')) return 'Only HR can manage cycles.';
    if (!Number.isInteger(year) || year < 2000 || year > 2100) return 'Enter a valid year.';
    if (!evaluationStartDate || !submissionDeadline) return 'Enter the evaluation start date and submission deadline.';
    if (evaluationStartDate > submissionDeadline) return 'The submission deadline must be after the evaluation start date.';
    if (cycles.some((cycle) => cycle.half === half && cycle.year === year)) return `${half} ${year} already exists.`;
    const cycle: EvaluationCycle = {
      id: uid('cy'),
      name: `${half} ${year}`,
      half,
      year,
      startDate: half === 'H1' ? `${year}-01-01` : `${year}-07-01`,
      endDate: half === 'H1' ? `${year}-06-30` : `${year}-12-31`,
      evaluationStartDate,
      submissionDeadline,
      status: 'draft'
    };
    setCycles((prev) => [...prev, cycle]);
    logAction('Created evaluation period', 'Cycles', cycle.name);
    return null;
  };

  const activateCycle: AppState['activateCycle'] = (cycleId) => {
    if (!can('manage')) return 'Only HR can manage cycles.';
    const cycle = cycles.find((item) => item.id === cycleId);
    if (!cycle || cycle.status !== 'draft') return 'Only a draft period can be activated.';
    if (activeCycle) return `Close ${activeCycle.name} before opening another period.`;
    setCycles((prev) => prev.map((item) => item.id === cycleId ? { ...item, status: 'active' } : item));
    logAction('Activated evaluation period', 'Cycles', cycle.name);
    notify({
      type: 'cycle',
      title: `${cycle.name} is open for KPI evaluation`,
      body: 'Assigned evaluators can now score their criteria.',
      employeeId: null
    });
    return null;
  };

  const closeCycle: AppState['closeCycle'] = (cycleId) => {
    if (!can('manage')) return 'Only HR can manage cycles.';
    const cycle = cycles.find((item) => item.id === cycleId);
    if (!cycle || cycle.status !== 'active') return 'Only the active period can be closed.';
    const periodEvaluations = kpiEvaluations.filter((evaluation) => evaluation.cycleId === cycleId);
    const eligible = employees.filter((employee) => eligibleForCycle(employee, cycle));
    if (periodEvaluations.length < eligible.length) return 'Every eligible employee needs an assigned KPI evaluation before closing.';
    if (periodEvaluations.some((evaluation) => evaluation.status !== 'approved')) {
      return 'Every assigned evaluation must receive final approval before the period closes.';
    }
    const closedAt = new Date().toISOString();
    setKpiEvaluations((prev) => prev.map((evaluation) =>
    evaluation.cycleId === cycleId ? { ...evaluation, status: 'closed', updatedAt: closedAt } : evaluation
    ));
    setCycles((prev) => prev.map((item) => item.id === cycleId ? { ...item, status: 'closed', closedAt } : item));
    logAction('Closed evaluation period', 'Cycles', `${cycle.name} · results published`, 'critical');
    notify({
      type: 'result',
      title: `${cycle.name} results published`,
      body: 'Approved KPI results are available under My Results and Reports.',
      employeeId: null
    });
    return null;
  };

  const updateMyProfile: AppState['updateMyProfile'] = (input) => {
    const firstName = input.firstName.trim();
    const lastName = input.lastName.trim();
    const email = input.email.trim().toLowerCase();
    if (!firstName || !lastName) return 'First and last name are required.';
    if (!email.includes('@')) return 'Enter a valid email address.';
    if (employees.some((employee) => employee.id !== me.id && employee.email.toLowerCase() === email)) {
      return 'Another employee already uses that email.';
    }
    setEmployees((prev) => prev.map((employee) => employee.id === me.id ? { ...employee, firstName, lastName, email } : employee));
    logAction('Updated own profile', 'Profile', `${fullName(me)} · ${email}`);
    return null;
  };

  const setTwoFactor: AppState['setTwoFactor'] = (enabled, recoveryCodes, secret) => {
    setEmployees((prev) => prev.map((employee) => employee.id === me.id ? {
      ...employee,
      twoFactor: enabled ?
      { enabled: true, enabledAt: new Date().toISOString(), secret, recoveryCodes: recoveryCodes ?? [] } :
      { enabled: false, enabledAt: null }
    } : employee));
    logAction(
      enabled ? 'Enabled two-factor authentication' : 'Disabled two-factor authentication',
      'Profile',
      fullName(me),
      enabled ? 'info' : 'warning'
    );
  };

  const updateRecoveryCodes: AppState['updateRecoveryCodes'] = (codes) => {
    setEmployees((prev) => prev.map((employee) =>
    employee.id === me.id && employee.twoFactor ?
    { ...employee, twoFactor: { ...employee.twoFactor, recoveryCodes: codes } } :
    employee
    ));
    logAction('Regenerated recovery codes', 'Profile', fullName(me), 'warning');
  };

  const resetData = () => {
    const fresh = seedData();
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch (error) {
      console.warn('Unable to clear saved KPI Engine data.', error);
    }
    setCurrentUserId('e-1');
    setTheme(fresh.theme);
    setBranches(fresh.branches);
    setTeams(fresh.teams);
    setRanks(fresh.ranks);
    setPositions(fresh.positions);
    setEmployees(fresh.employees);
    setAssignments(fresh.assignments);
    setCycles(fresh.cycles);
    setCriteria(fresh.criteria);
    setTemplates(fresh.templates);
    setKpiEvaluations(fresh.kpiEvaluations);
    setBands(fresh.bands);
    setAuditLogs(fresh.auditLogs);
    setNotifications(fresh.notifications);
    setBranding(fresh.branding);
  };

  const value: AppState = {
    authenticated,
    me,
    login: (email) => {
      const match = employees.find(
        (employee) => employee.status === 'active' && employee.email.toLowerCase() === email.trim().toLowerCase()
      );
      setCurrentUserId(match?.id ?? employees[0].id);
      setAuthenticated(true);
      return true;
    },
    logout: () => setAuthenticated(false),
    viewAs: setCurrentUserId,
    theme,
    toggleTheme: () => setTheme((current) => current === 'light' ? 'dark' : 'light'),
    branches,
    teams,
    ranks,
    positions,
    employees,
    assignments,
    cycles,
    criteria,
    templates,
    kpiEvaluations,
    bands,
    auditLogs,
    notifications: allNotifications.filter((notification) => notification.employeeId === null || notification.employeeId === me.id),
    branding,
    setBranches,
    setTeams,
    setRanks,
    setPositions,
    setEmployees,
    setAssignments,
    setCriteria,
    setTemplates,
    setBands,
    setBranding,
    access,
    can,
    activeCycle,
    myKpiEvaluations: can('approve') ? [] : kpiEvaluations.filter(
      (evaluation) => criteriaForEvaluator(evaluation, me.id).length > 0
    ),
    assignEvaluation,
    removeEvaluation,
    saveEvaluatorWork,
    correctCriterionScore,
    startManagementReview,
    approveEvaluation,
    returnEvaluation,
    createCycle,
    activateCycle,
    closeCycle,
    employeeEligible: eligibleForCycle,
    updateMyProfile,
    setTwoFactor,
    updateRecoveryCodes,
    notify,
    markNotificationsRead: () =>
    setNotifications((prev) =>
    prev.map((notification) => notification.employeeId === null || notification.employeeId === me.id ? { ...notification, read: true } : notification)
    ),
    logAction,
    resetData,
    employeeById,
    nameOf,
    teamById: (id) => teams.find((team) => team.id === id),
    branchById: (id) => branches.find((branch) => branch.id === id),
    rankById: (id) => ranks.find((rank) => rank.id === id),
    positionById: (id) => positions.find((position) => position.id === id),
    bandById: (id) => bands.find((band) => band.id === id),
    evaluationById,
    criterionById: (id) => criteria.find((criterion) => criterion.id === id),
    templateById: (id) => templates.find((template) => template.id === id),
    toasts,
    pushToast,
    dismissToast
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
