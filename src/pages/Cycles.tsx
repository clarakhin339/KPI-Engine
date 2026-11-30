import { useState, type ChangeEvent } from 'react';
import { LockIcon, PlusIcon } from 'lucide-react';
import { DataTable, type Column } from '../components/common/DataTable';
import { PageHeader } from '../components/common/PageHeader';
import { Panel } from '../components/common/Panel';
import { ScoreBar, StatusPill } from '../components/common/StatusPill';
import { Button } from '../components/ui/Button';
import { Dialog, DialogContent, DialogFooter, DialogHeader } from '../components/ui/Dialog';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { eligibleForCycle } from '../lib/kpi';
import { useApp } from '../lib/store';
import type { EvaluationCycle } from '../lib/types';
import { formatDate } from '../lib/utils';

export function CyclesPage() {
  const { cycles, activeCycle, employees, kpiEvaluations, createCycle, activateCycle, closeCycle, pushToast } = useApp();

  const latest = [...cycles].sort((a, b) => b.startDate.localeCompare(a.startDate))[0];
  const suggestion = !latest ?
  { half: 'H1' as const, year: new Date().getFullYear() } :
  latest.half === 'H1' ?
  { half: 'H2' as const, year: latest.year } :
  { half: 'H1' as const, year: latest.year + 1 };
  const defaultWindow = (nextHalf: 'H1' | 'H2', nextYear: number) => nextHalf === 'H1' ?
  { start: `${nextYear}-07-01`, deadline: `${nextYear}-07-07` } :
  { start: `${nextYear + 1}-01-01`, deadline: `${nextYear + 1}-01-07` };

  const [createOpen, setCreateOpen] = useState(false);
  const [closeOpen, setCloseOpen] = useState(false);
  const [half, setHalf] = useState<'H1' | 'H2'>(suggestion.half);
  const [year, setYear] = useState(String(suggestion.year));
  const [evaluationStartDate, setEvaluationStartDate] = useState(defaultWindow(suggestion.half, suggestion.year).start);
  const [submissionDeadline, setSubmissionDeadline] = useState(defaultWindow(suggestion.half, suggestion.year).deadline);
  const [error, setError] = useState('');

  const periodEvaluations = kpiEvaluations.filter((evaluation) => evaluation.cycleId === activeCycle?.id);
  const eligible = activeCycle ? employees.filter((employee) => eligibleForCycle(employee, activeCycle)) : [];
  const assigned = periodEvaluations.length;
  const approved = periodEvaluations.filter((evaluation) => evaluation.status === 'approved' || evaluation.status === 'closed').length;
  const unassigned = eligible.length - assigned;
  const awaitingApproval = periodEvaluations.filter((evaluation) => evaluation.status !== 'approved').length;

  const report = (failure: string | null, success: string) =>
  pushToast(failure ? { title: failure, tone: 'danger' } : { title: success, tone: 'success' });

  const columns: Column<EvaluationCycle>[] = [
  { key: 'name', header: 'Period', sortable: true, pinned: true, value: (cycle) => cycle.name, render: (cycle) => <span className="font-medium text-fg">{cycle.name}</span> },
  {
    key: 'period',
    header: 'Evaluation period',
    sortable: true,
    value: (cycle) => cycle.startDate,
    render: (cycle) =>
    <span className="whitespace-nowrap text-xs text-fgmuted">
          {formatDate(cycle.startDate)} → {formatDate(cycle.endDate)}
        </span>
  },
  {
    key: 'window',
    header: 'Submission window',
    value: (cycle) => cycle.evaluationStartDate,
    render: (cycle) =>
    <span className="whitespace-nowrap text-xs text-fgmuted">
          {formatDate(cycle.evaluationStartDate)} → {formatDate(cycle.submissionDeadline)}
        </span>
  },
  { key: 'status', header: 'Status', sortable: true, value: (cycle) => cycle.status, render: (cycle) => <StatusPill status={cycle.status} /> },
  {
    key: 'closed',
    header: 'Closed',
    value: (cycle) => cycle.closedAt ?? '',
    render: (cycle) =>
    cycle.closedAt ?
    <span className="flex items-center gap-1 whitespace-nowrap text-sm text-fgmuted">
          <LockIcon size={11} /> {formatDate(cycle.closedAt)}
        </span> :
    <span className="text-fgsubtle">—</span>
  },
  {
    key: 'action',
    header: '',
    align: 'right',
    render: (cycle) =>
    cycle.status === 'draft' ?
    <Button size="small" variant="secondary" onClick={() => report(activateCycle(cycle.id), `${cycle.name} is open for evaluation`)}>
          Activate
        </Button> :
    cycle.status === 'active' ?
    <Button size="small" variant="destructive" onClick={() => setCloseOpen(true)}>
          Close period
        </Button> :
    null
  }];


  return (
    <>
      <PageHeader
        breadcrumb={['HR & management', 'Cycles']}
        title="Evaluation periods"
        description="H1 and H2 periods define the work window and the scoring submission window. Employees are eligible after at least four months in the period."
        actions={
        <Button
          size="small"
          leftIcon={<PlusIcon size={14} />}
          onClick={() => {
            setHalf(suggestion.half);
            setYear(String(suggestion.year));
            setEvaluationStartDate(defaultWindow(suggestion.half, suggestion.year).start);
            setSubmissionDeadline(defaultWindow(suggestion.half, suggestion.year).deadline);
            setError('');
            setCreateOpen(true);
          }}>
            New period
          </Button>
        } />

      {activeCycle &&
      <Panel
        title={`Active period · ${activeCycle.name}`}
        description={`Evaluation window ${formatDate(activeCycle.evaluationStartDate)} → ${formatDate(activeCycle.submissionDeadline)}`}
        className="mb-4"
        actions={
        <Button size="small" variant="destructive" onClick={() => setCloseOpen(true)}>
              Close period
            </Button>
        }>
          <div className="mb-1 flex items-center justify-between">
            <span className="mono-label">Final approvals</span>
            <span className="font-mono text-xs text-fgmuted">{approved} / {assigned}</span>
          </div>
          <ScoreBar value={approved} max={Math.max(1, assigned)} tone="info" showValue={false} />
        </Panel>
      }

      <DataTable
        columns={columns}
        rows={[...cycles].sort((a, b) => b.startDate.localeCompare(a.startDate))}
        rowKey={(cycle) => cycle.id}
        searchable={false} />

      <Dialog isOpen={createOpen} onClose={() => setCreateOpen(false)} size="md">
        <DialogHeader>
          <h2 className="text-base font-semibold text-fg">New evaluation period</h2>
          <p className="text-xs text-fgmuted">
            H1 runs 1 Jan – 30 Jun. H2 runs 1 Jul – 31 Dec. Set the separate submission window.
          </p>
        </DialogHeader>
        <DialogContent className="max-h-[70vh] overflow-y-auto">
          <div className="grid grid-cols-2 gap-3">
            <Select
              label="Half"
              options={[
              { value: 'H1', label: 'H1 (Jan – Jun)' },
              { value: 'H2', label: 'H2 (Jul – Dec)' }]}
              value={half}
              onChange={(value: unknown) => {
                const nextHalf = value as 'H1' | 'H2';
                setHalf(nextHalf);
                const next = defaultWindow(nextHalf, Number(year));
                setEvaluationStartDate(next.start);
                setSubmissionDeadline(next.deadline);
              }} />
            <Input label="Year" type="number" value={year} onChange={(event: ChangeEvent<HTMLInputElement>) => setYear(event.target.value)} />
            <Input label="Evaluation start" type="date" value={evaluationStartDate} onChange={(event: ChangeEvent<HTMLInputElement>) => setEvaluationStartDate(event.target.value)} />
            <Input label="Submission deadline" type="date" value={submissionDeadline} onChange={(event: ChangeEvent<HTMLInputElement>) => setSubmissionDeadline(event.target.value)} />
          </div>
          {error && <p className="mt-3 text-sm text-danger">{error}</p>}
        </DialogContent>
        <DialogFooter>
          <Button variant="secondary" onClick={() => setCreateOpen(false)}>Cancel</Button>
          <Button
            onClick={() => {
              const failure = createCycle(half, Number(year), evaluationStartDate, submissionDeadline);
              if (failure) {
                setError(failure);
                return;
              }
              pushToast({ title: `${half} ${year} created`, tone: 'success' });
              setCreateOpen(false);
            }}>
            Create period
          </Button>
        </DialogFooter>
      </Dialog>

      <Dialog isOpen={closeOpen && !!activeCycle} onClose={() => setCloseOpen(false)} size="md">
        <DialogHeader>
          <h2 className="text-base font-semibold text-fg">Close {activeCycle?.name}?</h2>
        </DialogHeader>
        <DialogContent>
          <p className="text-sm text-fg">
            Closing publishes only evaluations that have already received Management Final Approval.
            The period itself is then closed and locked.
          </p>
          <ul className="mt-3 space-y-1.5 text-sm">
            <li className={unassigned > 0 ? 'text-danger' : 'text-fgmuted'}>
              {unassigned} eligible employee{unassigned === 1 ? '' : 's'} still need a KPI evaluation
            </li>
            <li className={awaitingApproval > 0 ? 'text-danger' : 'text-fgmuted'}>
              {awaitingApproval} assigned evaluation{awaitingApproval === 1 ? ' is' : 's are'} waiting for final approval
            </li>
          </ul>
        </DialogContent>
        <DialogFooter>
          <Button variant="secondary" onClick={() => setCloseOpen(false)}>Keep open</Button>
          <Button
            variant="destructive"
            onClick={() => {
              if (activeCycle) report(closeCycle(activeCycle.id), `${activeCycle.name} closed · results published`);
              setCloseOpen(false);
            }}>
            Close period
          </Button>
        </DialogFooter>
      </Dialog>
    </>);
}
