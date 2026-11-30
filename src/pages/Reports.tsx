import { useState, type ChangeEvent } from 'react';
import { DownloadIcon, ShieldCheckIcon } from 'lucide-react';
import { DataTable, type Column } from '../components/common/DataTable';
import { Drawer } from '../components/common/Drawer';
import { PageHeader } from '../components/common/PageHeader';
import { StatCard } from '../components/common/StatCard';
import { StatusPill } from '../components/common/StatusPill';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { EntryCard } from '../components/evaluation/EntryCard';
import { ScoreFields, toForm, toInput, type ScoreForm } from '../components/evaluation/ScoreFields';
import {
  allRequiredSubmitted,
  criteriaForGroup,
  evaluatorGroupLabel,
  evaluatorGroupStatus,
  REQUIRED_EVALUATOR_GROUPS,
  scorePercentage
} from '../lib/kpi';
import { useApp } from '../lib/store';
import type { EmployeeKpiEvaluation, EvaluatorGroup, ScoreBand } from '../lib/types';
import { download, formatDateTime, toCsv } from '../lib/utils';

interface Row {
  evaluation: EmployeeKpiEvaluation;
  band: ScoreBand | undefined;
  groupScores: Record<EvaluatorGroup, string>;
}

export function ReportsPage() {
  const {
    cycles,
    kpiEvaluations,
    branches,
    teams,
    bands,
    bandById,
    nameOf,
    can,
    access,
    startManagementReview,
    approveEvaluation,
    correctCriterionScore,
    pushToast,
    logAction
  } = useApp();

  const reportable = cycles.filter((cycle) => cycle.status !== 'draft').sort((a, b) => b.startDate.localeCompare(a.startDate));
  const [cycleId, setCycleId] = useState((reportable.find((cycle) => cycle.status === 'active') ?? reportable[0])?.id ?? '');
  const [branchFilter, setBranchFilter] = useState('all');
  const [teamFilter, setTeamFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [bandFilter, setBandFilter] = useState('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const cycle = reportable.find((item) => item.id === cycleId);
  const allRows: Row[] = kpiEvaluations.
  filter((evaluation) => evaluation.cycleId === cycleId).
  map((evaluation) => {
    const marks = evaluation.criteria.reduce((sum, criterion) => sum + (criterion.score ?? 0), 0);
    const allScored = evaluation.criteria.every((criterion) => criterion.score !== null);
    const provisionalScore = evaluation.finalScore ?? (allScored ? scorePercentage(marks, evaluation.totalMarks) : null);
    const band = bandById(evaluation.bandId) ?? (provisionalScore === null ? undefined : bands.find((item) => provisionalScore >= item.minScore));
    return {
      evaluation,
      band,
      groupScores: Object.fromEntries(REQUIRED_EVALUATOR_GROUPS.map((group) => {
        const criteria = criteriaForGroup(evaluation, group);
        const score = criteria.every((criterion) => criterion.score !== null) ?
        criteria.reduce((sum, criterion) => sum + (criterion.score ?? 0), 0) :
        null;
        const max = criteria.reduce((sum, criterion) => sum + criterion.maxMarks, 0);
        return [group, `${score ?? '—'} / ${max}`];
      })) as Record<EvaluatorGroup, string>
    };
  });
  const rows = allRows.filter(
    (row) =>
    (branchFilter === 'all' || row.evaluation.branchId === branchFilter) &&
    (teamFilter === 'all' || row.evaluation.teamId === teamFilter) &&
    (statusFilter === 'all' || row.evaluation.status === statusFilter) &&
    (bandFilter === 'all' || (bandFilter === 'none' ? !row.band : row.band?.id === bandFilter))
  );
  const scored = rows.map((row) => row.evaluation.finalScore).filter((score): score is number => score !== null);
  const average = scored.length ? (scored.reduce((sum, score) => sum + score, 0) / scored.length).toFixed(1) : '—';
  const ready = rows.filter((row) => row.evaluation.status === 'all-completed').length;
  const inReview = rows.filter((row) => row.evaluation.status === 'management-review').length;
  const approved = rows.filter((row) => row.evaluation.status === 'approved' || row.evaluation.status === 'closed').length;
  const selected = kpiEvaluations.find((evaluation) => evaluation.id === selectedId) ?? null;

  const exportCsv = () => {
    if (!cycle) return;
    download(
      `kpi-detail-${cycle.name.replace(/\s+/g, '-').toLowerCase()}.csv`,
      toCsv(rows.flatMap((row) => row.evaluation.criteria.map((criterion) => ({
        cycle: cycle.name,
        employee_id: row.evaluation.employeeCode,
        employee: row.evaluation.employeeName,
        team: row.evaluation.branchName,
        department: row.evaluation.teamName,
        position: row.evaluation.positionTitle,
        rank: row.evaluation.rankName,
        criterion: criterion.name,
        max_marks: criterion.maxMarks,
        evaluator_group: evaluatorGroupLabel(criterion.evaluatorGroup),
        evaluator: nameOf(criterion.evaluatorId),
        score: criterion.score ?? '',
        comment: criterion.comment,
        submitted_at: criterion.submittedAt ?? '',
        workflow_status: row.evaluation.status,
        final_score: row.evaluation.finalScore ?? '',
        rating: row.band?.label ?? '',
        discretionary_bonus: row.evaluation.discretionaryBonus ?? '',
        approved_by: nameOf(row.evaluation.approvedById),
        approved_at: row.evaluation.approvedAt ?? ''
      }))))
    );
    logAction('Exported KPI detail report', 'Reports', `${cycle.name} · ${rows.length} employee evaluations`);
    pushToast({ title: 'Export ready', description: 'CSV downloaded — opens in Excel.', tone: 'success' });
  };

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
  { key: 'team', header: 'Team', sortable: true, value: (row) => row.evaluation.branchName },
  { key: 'department', header: 'Department', sortable: true, value: (row) => row.evaluation.teamName },
  ...REQUIRED_EVALUATOR_GROUPS.map((group): Column<Row> => ({
    key: group,
    header: evaluatorGroupLabel(group),
    align: 'right',
    sortable: true,
    value: (row) => evaluatorGroupStatus(row.evaluation, group),
    render: (row) =>
    <span className="font-mono text-xs text-fgmuted">
          {row.groupScores[group]}
          <span className="block text-2xs">{evaluatorGroupStatus(row.evaluation, group)}</span>
        </span>
  })),
  {
    key: 'status',
    header: 'Workflow',
    sortable: true,
    value: (row) => row.evaluation.status,
    render: (row) => <StatusPill status={row.evaluation.status} />
  },
  {
    key: 'final',
    header: 'Final',
    align: 'right',
    sortable: true,
    value: (row) => row.evaluation.finalScore ?? -1,
    render: (row) => <span className="font-mono text-sm font-semibold text-fg">{row.evaluation.finalScore ?? '—'}</span>
  },
  {
    key: 'band',
    header: 'Rating',
    sortable: true,
    value: (row) => row.band?.label ?? '',
    render: (row) => row.band ? <StatusPill status={row.band.label} tone={row.band.tone} /> : <span className="text-fgsubtle">—</span>
  },
  {
    key: 'bonus',
    header: 'Extra bonus',
    align: 'right',
    value: (row) => row.evaluation.discretionaryBonus ?? -1,
    render: (row) => <span className="font-mono text-xs">{row.evaluation.discretionaryBonus ?? '—'}</span>
  }];


  return (
    <>
      <PageHeader
        breadcrumb={['HR & management', 'Reports']}
        title="KPI results"
        description="Criterion-level workflow, evaluator submission, Management approval and locked final results."
        meta={cycle && (cycle.status === 'closed' ? <StatusPill status="Published" tone="positive" /> : <StatusPill status="In progress · provisional" tone="warning" />)}
        actions={
        <>
            <div className="w-56">
              <Select
              options={reportable.map((item) => ({
                value: item.id,
                label: item.status === 'active' ? `${item.name} (in progress)` : item.name
              }))}
              value={cycleId}
              onChange={(value: unknown) => setCycleId(value as string)} />
            </div>
            <Button size="small" leftIcon={<DownloadIcon size={14} />} onClick={exportCsv} disabled={rows.length === 0}>
              Export CSV
            </Button>
          </>
        } />

      <div className="mb-4 grid grid-cols-2 gap-4 lg:grid-cols-4 xl:grid-cols-5">
        <StatCard label="Average final score" value={average} hint={`${scored.length} approved result${scored.length === 1 ? '' : 's'}`} />
        <StatCard label="Ready for review" value={String(ready)} hint="completion gate passed" />
        <StatCard label="In Management Review" value={String(inReview)} hint="review started" />
        <StatCard label="Approved" value={String(approved)} hint="locked final results" />
        <StatCard label="Employee evaluations" value={String(rows.length)} hint={cycle?.name ?? ''} />
      </div>

      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(row) => row.evaluation.id}
        onRowClick={(row) => setSelectedId(row.evaluation.id)}
        searchPlaceholder="Search by name or employee ID…"
        searchValue={(row) => `${row.evaluation.employeeName} ${row.evaluation.employeeCode} ${row.evaluation.status}`}
        pageSize={15}
        groupOptions={[
        { key: 'team', label: 'Team', get: (row) => row.evaluation.branchName || 'Unassigned' },
        { key: 'department', label: 'Department', get: (row) => row.evaluation.teamName || 'Unassigned' },
        { key: 'status', label: 'Status', get: (row) => row.evaluation.status },
        { key: 'band', label: 'Band', get: (row) => row.band?.label ?? 'Not scored' }]}
        filters={
        <>
            <div className="w-44">
              <Select
              options={[{ value: 'all', label: 'All teams' }, ...branches.map((branch) => ({ value: branch.id, label: branch.name }))]}
              value={branchFilter}
              onChange={(value: unknown) => {
                setBranchFilter(value as string);
                setTeamFilter('all');
              }} />
            </div>
            <div className="w-48">
              <Select
              key={branchFilter}
              options={[
              { value: 'all', label: 'All departments' },
              ...teams.filter((team) => branchFilter === 'all' || team.branchId === branchFilter).map((team) => ({ value: team.id, label: team.name }))]}
              value={teamFilter}
              onChange={(value: unknown) => setTeamFilter(value as string)} />
            </div>
            <div className="w-48">
              <Select
              options={[
              { value: 'all', label: 'All statuses' },
              { value: 'ready', label: 'Ready' },
              { value: 'in-progress', label: 'In progress' },
              { value: 'all-completed', label: 'All completed' },
              { value: 'management-review', label: 'Management review' },
              { value: 'approved', label: 'Approved' },
              { value: 'closed', label: 'Closed' }]}
              value={statusFilter}
              onChange={(value: unknown) => setStatusFilter(value as string)} />
            </div>
            <div className="w-40">
              <Select
              options={[
              { value: 'all', label: 'All bands' },
              ...bands.map((band) => ({ value: band.id, label: band.label })),
              { value: 'none', label: 'Not scored' }]}
              value={bandFilter}
              onChange={(value: unknown) => setBandFilter(value as string)} />
            </div>
          </>
        } />

      <ReviewDrawer
        key={selected?.id ?? 'none'}
        evaluation={selected}
        gateComplete={selected ? allRequiredSubmitted(selected, access) : false}
        canApprove={can('approve')}
        canCorrect={can('manage')}
        onClose={() => setSelectedId(null)}
        onStartReview={() => {
          if (!selected) return;
          const failure = startManagementReview(selected.id);
          pushToast(failure ? { title: failure, tone: 'danger' } : { title: 'Management Review started', description: selected.employeeName, tone: 'success' });
        }}
        onApprove={(bonus) => {
          if (!selected) return;
          const failure = approveEvaluation(selected.id, bonus);
          pushToast(failure ? { title: failure, tone: 'danger' } : { title: 'Final approval recorded', description: selected.employeeName, tone: 'success' });
        }}
        onCorrect={(criterionId, form, reason) => {
          if (!selected) return;
          const input = toInput(form);
          const failure = correctCriterionScore(selected.id, criterionId, input.score, input.comment, reason);
          pushToast(failure ? { title: failure, tone: 'danger' } : { title: 'Score correction saved', description: 'The audit log records the old and new score.', tone: 'success' });
        }} />
    </>);
}

function ReviewDrawer({
  evaluation,
  canApprove,
  canCorrect,
  onClose,
  onStartReview,
  onApprove,
  onCorrect,
  gateComplete
}: {
  evaluation: EmployeeKpiEvaluation | null;
  canApprove: boolean;
  canCorrect: boolean;
  onClose: () => void;
  onStartReview: () => void;
  onApprove: (bonus: number | null) => void;
  onCorrect: (criterionId: string, form: ScoreForm, reason: string) => void;
  gateComplete: boolean;
}) {
  const { nameOf } = useApp();
  const [bonus, setBonus] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ScoreForm>({ score: '', comment: '' });
  const [reason, setReason] = useState('');
  const complete = gateComplete;
  const reviewable = !!evaluation && (evaluation.status === 'all-completed' || evaluation.status === 'management-review');
  const correctable = !!evaluation && evaluation.status !== 'approved' && evaluation.status !== 'closed' && (canCorrect || (canApprove && reviewable));

  return (
    <Drawer
      open={!!evaluation}
      onClose={onClose}
      title={evaluation?.employeeName ?? ''}
      subtitle={evaluation ? `${evaluation.positionTitle} · ${evaluation.rankName} · ${evaluation.templateName}` : undefined}>
      {evaluation &&
      <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <StatusPill status={evaluation.status} />
            <StatusPill status={complete ? 'completion gate passed' : 'completion gate blocked'} tone={complete ? 'positive' : 'warning'} />
          </div>

          <ul className="space-y-2">
            {evaluation.criteria.map((criterion) =>
          <li key={criterion.id}>
                {editingId === criterion.id ?
            <div className="rounded border border-linestrong p-3">
                    <ScoreFields idPrefix={`report-${criterion.id}`} criterion={criterion} form={form} onChange={setForm} />
                    <Input
                label="Reason for correction"
                value={reason}
                onChange={(event: ChangeEvent<HTMLInputElement>) => setReason(event.target.value)}
                placeholder="Required · recorded in audit history" />
                    <div className="mt-3 flex justify-end gap-2">
                      <Button size="small" variant="secondary" onClick={() => setEditingId(null)}>Cancel</Button>
                      <Button
                  size="small"
                  onClick={() => {
                    onCorrect(criterion.id, form, reason);
                    setEditingId(null);
                    setReason('');
                  }}>
                        Save correction
                      </Button>
                    </div>
                  </div> :
            <EntryCard
              criterion={criterion}
              actions={
              correctable &&
              <Button
                size="small"
                variant="secondary"
                onClick={() => {
                  setEditingId(criterion.id);
                  setForm(toForm(criterion));
                  setReason('');
                }}>
                        Correct / adjust
                      </Button>
              } />
            }
              </li>
          )}
          </ul>

          <div className="rounded border border-line p-3">
            <div className="grid grid-cols-2 gap-3">
              <div><p className="mono-label">Raw marks</p><p className="mt-1 font-mono text-lg text-fg">{evaluation.criteria.reduce((sum, criterion) => sum + (criterion.score ?? 0), 0)} / {evaluation.totalMarks}</p></div>
              <div><p className="mono-label">Final score</p><p className="mt-1 font-mono text-lg text-fg">{evaluation.finalScore ?? '—'}%</p></div>
            </div>
            {evaluation.approvedAt &&
          <p className="mt-3 font-mono text-2xs text-fgsubtle">
                Approved by {nameOf(evaluation.approvedById)} · {formatDateTime(evaluation.approvedAt)}
              </p>
          }
          </div>

          {canApprove && reviewable &&
        <div className="rounded border border-line p-3">
              <div className="mb-3 flex items-center gap-2">
                <ShieldCheckIcon size={15} className="text-accent" />
                <p className="text-sm font-semibold text-fg">Management review and final approval</p>
              </div>
              <Input
            label="Additional discretionary bonus"
            type="number"
            value={bonus}
            onChange={(event: ChangeEvent<HTMLInputElement>) => setBonus(event.target.value)}
            helperText="Stored separately from regular KPI-based bonus eligibility." />
              <div className="mt-3 flex justify-end gap-2">
                {evaluation.status === 'all-completed' &&
            <Button variant="secondary" onClick={onStartReview}>Start Management Review</Button>
            }
                <Button
              onClick={() => onApprove(bonus.trim() === '' ? null : Number(bonus))}
              leftIcon={<ShieldCheckIcon size={14} />}>
                  Final approval
                </Button>
              </div>
            </div>
        }
        </div>
      }
    </Drawer>);
}
