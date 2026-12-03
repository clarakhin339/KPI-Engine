import { useState, type ChangeEvent } from 'react';
import { Navigate } from 'react-router-dom';
import { EyeIcon, RotateCcwIcon, ShieldCheckIcon } from 'lucide-react';
import { PageHeader } from '../components/common/PageHeader';
import { DataTable } from '../components/common/DataTable';
import { StatusPill } from '../components/common/StatusPill';
import { Button } from '../components/ui/Button';
import { Dialog, DialogContent, DialogFooter, DialogHeader } from '../components/ui/Dialog';
import { Input } from '../components/ui/Input';
import {
  finalMarks,
  progressByEvaluator,
  scorePercentage } from
'../lib/kpi';
import { useApp } from '../lib/store';
import type { EmployeeKpiEvaluation } from '../lib/types';
import { formatDateTime } from '../lib/utils';

function daysWaiting(iso: string) {
  return Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 86400000));
}

export function ApprovalsPage() {
  const {
    kpiEvaluations,
    cycles,
    employeeById,
    teamById,
    nameOf,
    startManagementReview,
    approveEvaluation,
    returnEvaluation,
    pushToast,
    can
  } = useApp();

  const canAct = can('approve');

  const [approving, setApproving] = useState<EmployeeKpiEvaluation | null>(null);
  const [returning, setReturning] = useState<EmployeeKpiEvaluation | null>(null);
  const [bonus, setBonus] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  const queue = kpiEvaluations.
  filter((evaluation) => evaluation.status === 'all-completed' || evaluation.status === 'management-review').
  sort((a, b) => a.updatedAt.localeCompare(b.updatedAt));

  if (!canAct && !can('view_reports') && !can('manage')) return <Navigate to="/" replace />;

  const confirmApprove = () => {
    if (!approving) return;
    const failure = approveEvaluation(approving.id, bonus.trim() === '' ? null : Number(bonus));
    if (failure) return setError(failure);
    pushToast({ title: `${approving.employeeName} approved`, tone: 'success' });
    setApproving(null);
  };

  const confirmReturn = () => {
    if (!returning) return;
    const failure = returnEvaluation(returning.id, reason);
    if (failure) return setError(failure);
    pushToast({ title: `${returning.employeeName} returned for revision`, tone: 'success' });
    setReturning(null);
  };

  return (
    <>
      <PageHeader
        breadcrumb={['HR & management', 'Approvals']}
        title="Approval management"
        description="Completed evaluations waiting for Management review and final approval. Returned evaluations go back to their evaluators for revision." />

      <DataTable
        rows={queue}
        rowKey={(evaluation) => evaluation.id}
        searchable
        searchValue={(evaluation) => evaluation.employeeName}
        searchPlaceholder="Search employees…"
        emptyMessage="No evaluations are waiting for approval."
        columns={[
        {
          key: 'employee',
          header: 'Employee',
          sortable: true,
          value: (evaluation) => evaluation.employeeName,
          render: (evaluation) => {
            const employee = employeeById(evaluation.employeeId);
            return (
              <span>
                  <span className="block text-sm text-fg">
                    {employee ? `${employee.firstName} ${employee.lastName}` : evaluation.employeeName}
                  </span>
                  <span className="block font-mono text-2xs text-fgsubtle">
                    {(employee ? teamById(employee.teamId)?.name : evaluation.teamName) ?? '—'} · {evaluation.positionTitle}
                  </span>
                </span>);

          }
        },
        {
          key: 'period',
          header: 'Period',
          sortable: true,
          value: (evaluation) => cycles.find((cycle) => cycle.id === evaluation.cycleId)?.name ?? '',
          render: (evaluation) =>
          <span className="whitespace-nowrap text-sm text-fg">
                {cycles.find((cycle) => cycle.id === evaluation.cycleId)?.name ?? '—'}
              </span>
        },
        {
          key: 'score',
          header: 'Score',
          align: 'right',
          sortable: true,
          value: (evaluation) => scorePercentage(finalMarks(evaluation), evaluation.totalMarks) ?? 0,
          render: (evaluation) =>
          <span className="whitespace-nowrap">
                <span className="font-mono text-sm font-semibold text-fg">
                  {scorePercentage(finalMarks(evaluation), evaluation.totalMarks) ?? '—'}%
                </span>
                <span className="ml-1.5 font-mono text-2xs text-fgmuted">
                  {finalMarks(evaluation) ?? 0}/{evaluation.totalMarks}
                </span>
              </span>

        },
        {
          key: 'evaluators',
          header: 'Evaluators',
          render: (evaluation) =>
          <span className="flex max-w-[220px] flex-wrap items-center gap-1">
                {progressByEvaluator(evaluation).map((progress) =>
            <span
              key={progress.evaluatorId}
              className={`inline-flex items-center whitespace-nowrap rounded-full border px-1.5 py-0.5 font-mono text-2xs leading-none ${
              progress.submitted === progress.total ?
              'border-positive/40 bg-positive/10 text-positive' :
              'border-warning/40 bg-warning/10 text-warning'}`
              }>
                  {nameOf(progress.evaluatorId)} {progress.submitted}/{progress.total}
                </span>
            )}
              </span>

        },
        {
          key: 'updated',
          header: 'Latest update',
          sortable: true,
          value: (evaluation) => evaluation.updatedAt,
          render: (evaluation) =>
          <span>
                <span className="block whitespace-nowrap font-mono text-xs text-fgmuted">{formatDateTime(evaluation.updatedAt)}</span>
                <span className="block font-mono text-2xs text-fgsubtle">
                  waiting {daysWaiting(evaluation.updatedAt)}d
                </span>
              </span>

        },
        {
          key: 'status',
          header: 'Status',
          render: (evaluation) => <StatusPill status={evaluation.status} />
        },
        {
          key: 'actions',
          header: 'Actions',
          align: 'right',
          render: (evaluation) =>
          canAct ?
          <span className="flex items-center justify-end gap-1.5 whitespace-nowrap">
                {evaluation.status === 'all-completed' &&
            <Button size="small" variant="secondary" leftIcon={<EyeIcon size={13} />} onClick={() => startManagementReview(evaluation.id)}>
                    Start review
                  </Button>
            }
                <Button
              size="small"
              variant="secondary"
              leftIcon={<RotateCcwIcon size={13} />}
              onClick={() => {
                setReason('');
                setError('');
                setReturning(evaluation);
              }}>
                  Return
                </Button>
                <Button
              size="small"
              leftIcon={<ShieldCheckIcon size={13} />}
              onClick={() => {
                setBonus('');
                setError('');
                setApproving(evaluation);
              }}>
                  Approve
                </Button>
              </span> :
          <span className="text-xs text-fgsubtle">Management only</span>

        }]
        } />

      <Dialog isOpen={!!approving} onClose={() => setApproving(null)} size="md">
        <DialogHeader>
          <h2 className="text-base font-semibold text-fg">Approve {approving?.employeeName}</h2>
          <p className="text-xs text-fgmuted">
            {approving && `Final score ${scorePercentage(finalMarks(approving), approving.totalMarks) ?? '—'}% · this locks the evaluation.`}
          </p>
        </DialogHeader>
        <DialogContent className="max-h-[70vh] overflow-y-auto">
          <Input
            label="Additional discretionary bonus"
            type="number"
            value={bonus}
            onChange={(event: ChangeEvent<HTMLInputElement>) => setBonus(event.target.value)}
            helperText="Optional · stored separately from regular KPI-based bonus eligibility." />
          
          {error && <p className="mt-3 text-sm text-danger">{error}</p>}
        </DialogContent>
        <DialogFooter>
          <Button variant="secondary" onClick={() => setApproving(null)}>Cancel</Button>
          <Button leftIcon={<ShieldCheckIcon size={14} />} onClick={confirmApprove}>Final approval</Button>
        </DialogFooter>
      </Dialog>

      <Dialog isOpen={!!returning} onClose={() => setReturning(null)} size="md">
        <DialogHeader>
          <h2 className="text-base font-semibold text-fg">Return {returning?.employeeName}</h2>
          <p className="text-xs text-fgmuted">
            Sends this evaluation back to its evaluators for revision. They are notified and must resubmit before review.
          </p>
        </DialogHeader>
        <DialogContent className="max-h-[70vh] overflow-y-auto">
          <Input
            label="Reason for return"
            value={reason}
            onChange={(event: ChangeEvent<HTMLInputElement>) => setReason(event.target.value)}
            placeholder="Required · recorded in audit history" />
          
          {error && <p className="mt-3 text-sm text-danger">{error}</p>}
        </DialogContent>
        <DialogFooter>
          <Button variant="secondary" onClick={() => setReturning(null)}>Cancel</Button>
          <Button variant="destructive" leftIcon={<RotateCcwIcon size={14} />} onClick={confirmReturn}>Return evaluation</Button>
        </DialogFooter>
      </Dialog>
    </>);

}
