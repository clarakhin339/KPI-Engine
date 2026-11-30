import { useState } from 'react';
import { PageHeader } from '../components/common/PageHeader';
import { Panel } from '../components/common/Panel';
import { DataTable, type Column } from '../components/common/DataTable';
import { ScoreBar, StatusPill } from '../components/common/StatusPill';
import { Button } from '../components/ui/Button';
import { Select } from '../components/ui/Select';
import { EvaluationDrawer } from '../components/evaluation/EvaluationDrawer';
import { criteriaForEvaluator } from '../lib/kpi';
import { scoringLabel } from '../lib/permissions';
import { useApp } from '../lib/store';
import type { EmployeeKpiEvaluation, EvaluatorSubmissionStatus } from '../lib/types';
import { formatDate } from '../lib/utils';

interface Row {
  evaluation: EmployeeKpiEvaluation;
  status: EvaluatorSubmissionStatus;
  assigned: number;
  submitted: number;
  score: number | null;
  max: number;
}

export function ScoreTeamPage() {
  const {
    me,
    access,
    myKpiEvaluations,
    activeCycle,
    teams,
    employees,
    employeeById
  } = useApp();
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

  const rows: Row[] = myKpiEvaluations.
  filter((evaluation) => evaluation.cycleId === activeCycle.id).
  map((evaluation) => {
    const criteria = criteriaForEvaluator(evaluation, me.id);
    const submitted = criteria.filter((criterion) => criterion.status === 'submitted').length;
    const started = criteria.some((criterion) => criterion.status !== 'pending');
    return {
      evaluation,
      status: submitted === criteria.length ? 'submitted' : started ? 'in-progress' : 'pending',
      assigned: criteria.length,
      submitted,
      score: criteria.every((criterion) => criterion.score !== null) ?
      criteria.reduce((sum, criterion) => sum + (criterion.score ?? 0), 0) :
      null,
      max: criteria.reduce((sum, criterion) => sum + criterion.maxMarks, 0)
    };
  });
  const submittedEvaluations = rows.filter((row) => row.status === 'submitted').length;
  const drafts = rows.filter((row) => row.status === 'in-progress').length;
  const teamIds = Array.from(new Set(rows.map((row) => row.evaluation.teamId)));
  const filtered = rows.filter(
    (row) =>
    (teamFilter === 'all' || row.evaluation.teamId === teamFilter) &&
    (statusFilter === 'all' || row.status === statusFilter)
  );

  const columns: Column<Row>[] = [
  {
    key: 'employee',
    header: 'Employee',
    sortable: true,
    pinned: true,
    value: (row) => row.evaluation.employeeName,
    render: (row) =>
    <div className="min-w-0">
          <p className="truncate font-medium text-fg">{row.evaluation.employeeName}</p>
          <p className="truncate font-mono text-2xs text-fgsubtle">{row.evaluation.employeeCode}</p>
        </div>
  },
  { key: 'department', header: 'Department', sortable: true, value: (row) => row.evaluation.teamName },
  { key: 'rank', header: 'Rank', sortable: true, value: (row) => row.evaluation.rankName },
  { key: 'position', header: 'Position', sortable: true, value: (row) => row.evaluation.positionTitle },
  {
    key: 'criteria',
    header: 'Assigned criteria',
    align: 'right',
    sortable: true,
    value: (row) => row.assigned,
    render: (row) => <span className="font-mono text-xs">{row.submitted} / {row.assigned}</span>
  },
  {
    key: 'score',
    header: 'My marks',
    align: 'right',
    sortable: true,
    value: (row) => row.score ?? -1,
    render: (row) => <span className="font-mono text-sm font-semibold text-fg">{row.score ?? '—'} / {row.max}</span>
  },
  { key: 'status', header: 'Status', sortable: true, value: (row) => row.status, render: (row) => <StatusPill status={row.status} /> },
  {
    key: 'action',
    header: '',
    align: 'right',
    render: (row) =>
    <Button
      size="small"
      variant={row.status === 'submitted' ? 'secondary' : 'primary'}
      onClick={(event) => {
        event.stopPropagation();
        setSelectedId(row.evaluation.employeeId);
      }}>
          {row.status === 'submitted' ? 'View' : 'Score'}
        </Button>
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
            <span className="text-fgmuted"> / {rows.length} evaluations submitted</span>
            {drafts > 0 && <span className="text-fgmuted"> · {drafts} in progress</span>}
          </p>
          <div className="min-w-[160px] flex-1">
            <ScoreBar
              value={submittedEvaluations}
              max={Math.max(1, rows.length)}
              tone={submittedEvaluations === rows.length && rows.length > 0 ? 'positive' : 'info'}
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
          rowKey={(row) => row.evaluation.id}
          onRowClick={(row) => setSelectedId(row.evaluation.employeeId)}
          searchPlaceholder="Search by name or employee ID…"
          searchValue={(row) => `${row.evaluation.employeeName} ${row.evaluation.employeeCode}`}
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
        <li key={row.evaluation.id}>
            <button
            onClick={() => setSelectedId(row.evaluation.employeeId)}
            className="flex w-full items-center gap-3 rounded-lg border border-line bg-surface p-3 text-left">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-fg">{row.evaluation.employeeName}</span>
                <span className="block truncate text-xs text-fgmuted">
                  {[row.evaluation.rankName, row.evaluation.teamName].filter(Boolean).join(' · ')}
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
