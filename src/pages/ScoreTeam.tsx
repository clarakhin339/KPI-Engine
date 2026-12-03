import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '../components/common/PageHeader';
import { Panel } from '../components/common/Panel';
import { DataTable, type Column } from '../components/common/DataTable';
import { ScoreBar, StatusPill } from '../components/common/StatusPill';
import { Button } from '../components/ui/Button';
import { Select } from '../components/ui/Select';
import { EvaluationDrawer } from '../components/evaluation/EvaluationDrawer';
import { criteriaForEvaluator } from '../lib/kpi';
import { canBeEvaluated, canSeeEmployee, scoringLabel } from '../lib/permissions';
import { useApp } from '../lib/store';
import type { Employee, EmployeeKpiEvaluation } from '../lib/types';
import { formatDate, fullName } from '../lib/utils';

interface Row {
  evaluation: EmployeeKpiEvaluation | null;
  employeeId: string;
  name: string;
  code: string;
  department: string;
  rank: string;
  position: string;
  status: string;
  assigned: number;
  submitted: number;
  score: number | null;
  max: number;
}

export function ScoreTeamPage() {
  const {
    me,
    can,
    access,
    myKpiEvaluations,
    kpiEvaluations,
    activeCycle,
    teams,
    employees,
    employeeById,
    teamById,
    rankById,
    positionById
  } = useApp();
  const navigate = useNavigate();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [teamFilter, setTeamFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const title = scoringLabel(access, me);

  if (!activeCycle) {
    return (
      <>
        <PageHeader breadcrumb={['My work', title]} title={title} />
        <Panel dashed>
          <p className="py-8 text-center text-sm text-fgmuted">
            No evaluation period is active right now. Scoring becomes available when HR activates one.
          </p>
        </Panel>
      </>);
  }

  const evaluatedIds = new Set(
    kpiEvaluations.
    filter((evaluation) => evaluation.cycleId === activeCycle.id).
    map((evaluation) => evaluation.employeeId)
  );
  const liveFields = (employee: Employee | undefined, evaluation: EmployeeKpiEvaluation) => ({
    name: employee ? fullName(employee) : evaluation.employeeName,
    code: employee?.employeeCode ?? evaluation.employeeCode,
    department: employee ? teamById(employee.teamId)?.name ?? '' : evaluation.teamName,
    rank: employee ? rankById(employee.rankId)?.name ?? '' : evaluation.rankName,
    position: employee ? positionById(employee.positionId)?.title ?? '' : evaluation.positionTitle
  });
  const scoredRows: Row[] = myKpiEvaluations.
  filter((evaluation) => evaluation.cycleId === activeCycle.id).
  map((evaluation) => {
    const criteria = criteriaForEvaluator(evaluation, me.id);
    const submitted = criteria.filter((criterion) => criterion.status === 'submitted').length;
    const started = criteria.some((criterion) => criterion.status !== 'pending');
    return {
      evaluation,
      employeeId: evaluation.employeeId,
      ...liveFields(employeeById(evaluation.employeeId), evaluation),
      status: submitted === criteria.length ? 'submitted' : started ? 'in-progress' : 'pending',
      assigned: criteria.length,
      submitted,
      score: criteria.every((criterion) => criterion.score !== null) ?
      criteria.reduce((sum, criterion) => sum + (criterion.score ?? 0), 0) :
      null,
      max: criteria.reduce((sum, criterion) => sum + criterion.maxMarks, 0)
    };
  });
  const scoredIds = new Set(scoredRows.map((row) => row.employeeId));
  const otherEvalRows: Row[] = kpiEvaluations.
  filter(
    (evaluation) =>
    evaluation.cycleId === activeCycle.id &&
    evaluation.employeeId !== me.id &&
    !scoredIds.has(evaluation.employeeId) &&
    !!employeeById(evaluation.employeeId) &&
    canSeeEmployee(access, me.id, employeeById(evaluation.employeeId) as Employee)
  ).
  map((evaluation) => ({
    evaluation,
    employeeId: evaluation.employeeId,
    ...liveFields(employeeById(evaluation.employeeId), evaluation),
    status: evaluation.status,
    assigned: 0,
    submitted: 0,
    score: null,
    max: 0
  }));
  const unassignedRows: Row[] = employees.
  filter(
    (employee) =>
    employee.id !== me.id &&
    canSeeEmployee(access, me.id, employee) &&
    canBeEvaluated(access, employee.id) &&
    !evaluatedIds.has(employee.id)
  ).
  map((employee) => ({
    evaluation: null,
    employeeId: employee.id,
    name: fullName(employee),
    code: employee.employeeCode,
    department: teamById(employee.teamId)?.name ?? '',
    rank: rankById(employee.rankId)?.name ?? '',
    position: positionById(employee.positionId)?.title ?? '',
    status: employee.external ? 'external' : employee.status !== 'active' ? 'inactive' : 'not-setup',
    assigned: 0,
    submitted: 0,
    score: null,
    max: 0
  }));
  const rows = [...scoredRows, ...otherEvalRows, ...unassignedRows];
  const submittedEvaluations = scoredRows.filter((row) => row.status === 'submitted').length;
  const drafts = scoredRows.filter((row) => row.status === 'in-progress').length;
  const teamIds = Array.from(new Set(rows.map((row) => employeeById(row.employeeId)?.teamId ?? row.evaluation?.teamId)));
  const filtered = rows.filter(
    (row) =>
    (teamFilter === 'all' || (employeeById(row.employeeId)?.teamId ?? row.evaluation?.teamId) === teamFilter) &&
    (statusFilter === 'all' || row.status === statusFilter)
  );

  const columns: Column<Row>[] = [
  {
    key: 'employee',
    header: 'Employee',
    sortable: true,
    pinned: true,
    value: (row) => row.name,
    render: (row) =>
    <div className="min-w-0">
          <p className="truncate font-medium text-fg">{row.name}</p>
          <p className="truncate font-mono text-2xs text-fgsubtle">{row.code}</p>
        </div>
  },
  { key: 'department', header: 'Department', sortable: true, value: (row) => row.department },
  { key: 'rank', header: 'Rank', sortable: true, value: (row) => row.rank },
  { key: 'position', header: 'Position', sortable: true, value: (row) => row.position },
  {
    key: 'criteria',
    header: 'Assigned criteria',
    align: 'right',
    sortable: true,
    value: (row) => row.assigned,
    render: (row) =>
    row.evaluation ?
    <span className="font-mono text-xs">{row.submitted} / {row.assigned}</span> :
    <span className="text-fgsubtle">—</span>
  },
  {
    key: 'score',
    header: 'My marks',
    align: 'right',
    sortable: true,
    value: (row) => row.score ?? -1,
    render: (row) =>
    row.evaluation ?
    <span className="font-mono text-sm font-semibold text-fg">{row.score ?? '—'} / {row.max}</span> :
    <span className="text-fgsubtle">—</span>
  },
  { key: 'status', header: 'Status', sortable: true, value: (row) => row.status, render: (row) => <StatusPill status={row.status} /> },
  {
    key: 'action',
    header: '',
    align: 'right',
    render: (row) => {
      if (row.evaluation) {
        return (
          <Button
            size="small"
            variant={row.status === 'submitted' ? 'secondary' : 'primary'}
            onClick={(event) => {
              event.stopPropagation();
              setSelectedId(row.employeeId);
            }}>
              {row.status === 'submitted' ? 'View' : 'Score'}
            </Button>);
      }
      if (row.status === 'not-setup' && can('manage')) {
        return (
          <Button
            size="small"
            variant="primary"
            onClick={(event) => {
              event.stopPropagation();
              navigate('/admin/evaluation-setup');
            }}>
              Set up
            </Button>);
      }
      return <span className="text-fgsubtle">—</span>;
    }
  }];


  return (
    <>
      <PageHeader
        breadcrumb={['My work', title]}
        title={title}
        description="Score only the KPI criteria explicitly assigned to you. Department responsibility controls who you can see, not what you can score."
        meta={
        <>
            <StatusPill status={activeCycle.name} tone="positive" />
            <span className="font-mono text-2xs uppercase tracking-wider text-fgsubtle">
              Deadline {formatDate(activeCycle.submissionDeadline)}
            </span>
          </>
        } />

      <Panel className="mb-4">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <p className="text-sm text-fg">
            <span className="font-mono text-xl font-semibold">{submittedEvaluations}</span>
            <span className="text-fgmuted"> / {scoredRows.length} evaluations submitted</span>
            {drafts > 0 && <span className="text-fgmuted"> · {drafts} in progress</span>}
            {unassignedRows.length > 0 && <span className="text-fgmuted"> · {unassignedRows.length} not set up</span>}
          </p>
          <div className="min-w-[160px] flex-1">
            <ScoreBar
              value={submittedEvaluations}
              max={Math.max(1, scoredRows.length)}
              tone={submittedEvaluations === scoredRows.length && scoredRows.length > 0 ? 'positive' : 'info'}
              showValue={false} />
          </div>
        </div>
      </Panel>

      <div className="mb-3 flex flex-wrap gap-2">
        {teamIds.length > 1 &&
        <div className="w-52">
            <Select
            options={[
            { value: 'all', label: 'All departments' },
            ...teams.filter((team) => teamIds.includes(team.id)).map((team) => ({ value: team.id, label: team.name }))]}
            value={teamFilter}
            onChange={(value: unknown) => setTeamFilter(value as string)} />
          </div>
        }
        <div className="w-44">
          <Select
            options={[
            { value: 'all', label: 'All statuses' },
            { value: 'pending', label: 'Pending' },
            { value: 'in-progress', label: 'In progress' },
            { value: 'submitted', label: 'Submitted' }]}
            value={statusFilter}
            onChange={(value: unknown) => setStatusFilter(value as string)} />
        </div>
      </div>

      <div className="hidden sm:block">
        <DataTable
          columns={columns}
          rows={filtered}
          rowKey={(row) => row.employeeId}
          onRowClick={(row) => { if (row.evaluation) setSelectedId(row.employeeId); }}
          searchPlaceholder="Search by name or employee ID…"
          searchValue={(row) => `${row.name} ${row.code}`}
          pageSize={15}
          emptyMessage="No assigned criteria match the current filters." />
      </div>

      <ul className="space-y-2 sm:hidden">
        {filtered.length === 0 &&
        <li className="rounded-lg border border-line bg-surface p-6 text-center text-sm text-fgmuted">
            No assigned criteria match the current filters.
          </li>
        }
        {filtered.map((row) =>
        <li key={row.employeeId}>
            <button
            onClick={() => { if (row.evaluation) setSelectedId(row.employeeId); }}
            className="flex w-full items-center gap-3 rounded-lg border border-line bg-surface p-3 text-left">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-fg">{row.name}</span>
                <span className="block truncate text-xs text-fgmuted">
                  {[row.rank, row.department].filter(Boolean).join(' · ')}
                </span>
                <span className="mt-1.5 block"><StatusPill status={row.status} /></span>
              </span>
              <span className="font-mono text-xl text-fg">{row.score ?? '—'}</span>
            </button>
          </li>
        )}
      </ul>

      <EvaluationDrawer
        employee={employees.find((employee) => employee.id === selectedId) ?? employeeById(selectedId) ?? null}
        onClose={() => setSelectedId(null)} />
    </>);
}
