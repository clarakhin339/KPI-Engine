import { useState } from 'react';
import { LockIcon } from 'lucide-react';
import { Drawer } from '../common/Drawer';
import { StatusPill } from '../common/StatusPill';
import { Button } from '../ui/Button';
import { EntryCard } from './EntryCard';
import { ScoreFields, toForm, toInput, type ScoreForm } from './ScoreFields';
import { criteriaForEvaluator } from '../../lib/kpi';
import { useApp } from '../../lib/store';
import type { Employee } from '../../lib/types';
import { fullName } from '../../lib/utils';

export function EvaluationDrawer({
  employee,
  onClose
}: {employee: Employee | null;onClose: () => void;}) {
  const { rankById, positionById, teamById } = useApp();
  return (
    <Drawer
      open={!!employee}
      onClose={onClose}
      title={fullName(employee ?? undefined)}
      subtitle={
      employee ?
      [rankById(employee.rankId)?.name, positionById(employee.positionId)?.title, teamById(employee.teamId)?.name].
      filter(Boolean).
      join(' · ') :
      undefined}>
      {employee && <DrawerBody key={employee.id} employee={employee} onClose={onClose} />}
    </Drawer>);
}

function DrawerBody({ employee, onClose }: {employee: Employee;onClose: () => void;}) {
  const {
    me,
    can,
    activeCycle,
    cycles,
    kpiEvaluations,
    saveEvaluatorWork,
    correctCriterionScore,
    bandById,
    pushToast
  } = useApp();

  const evaluation = kpiEvaluations.find(
    (entry) => entry.employeeId === employee.id && entry.cycleId === activeCycle?.id
  );
  const myCriteria = evaluation ? criteriaForEvaluator(evaluation, me.id) : [];
  const locked = evaluation?.status === 'approved' || evaluation?.status === 'closed';
  const canCorrect = !!evaluation && !locked && (can('manage') || (can('approve') && (evaluation.status === 'all-completed' || evaluation.status === 'management-review')));
  const visibleCriteria = evaluation?.criteria.filter(
    (criterion) => criterion.evaluatorId === me.id || canCorrect
  ) ?? [];
  const editable = !!evaluation && activeCycle?.status === 'active' && !locked &&
  myCriteria.some((criterion) => criterion.status !== 'submitted');

  const employeeHistory = kpiEvaluations.filter(
    (entry) => entry.employeeId === employee.id && (entry.status === 'approved' || entry.status === 'closed')
  );

  const [forms, setForms] = useState<Record<string, ScoreForm>>(() =>
  Object.fromEntries(myCriteria.map((criterion) => [criterion.id, toForm(criterion)]))
  );
  const [error, setError] = useState('');
  const [revisingId, setRevisingId] = useState<string | null>(null);
  const [reviseForm, setReviseForm] = useState<ScoreForm>({ score: '', comment: '' });
  const [reason, setReason] = useState('');
  const [reviseError, setReviseError] = useState('');

  const save = (submit: boolean) => {
    if (!evaluation) return;
    const inputs = myCriteria.map((criterion) => {
      const form = forms[criterion.id] ?? toForm(criterion);
      const input = toInput(form);
      return { criterionId: criterion.id, score: input.score, comment: input.comment };
    });
    const failure = saveEvaluatorWork(evaluation.id, inputs, submit);
    if (failure) {
      setError(failure);
      return;
    }
    setError('');
    pushToast({
      title: submit ? 'Assigned criteria submitted' : 'Draft saved',
      description: fullName(employee),
      tone: 'success'
    });
    if (submit) onClose();
  };

  const revise = () => {
    if (!evaluation || !revisingId) return;
    const input = toInput(reviseForm);
    const failure = correctCriterionScore(evaluation.id, revisingId, input.score, input.comment, reason);
    if (failure) {
      setReviseError(failure);
      return;
    }
    setRevisingId(null);
    setReason('');
    setReviseError('');
    pushToast({ title: 'Score corrected', description: 'The change is recorded in the audit log.', tone: 'success' });
  };

  if (!evaluation) {
    return (
      <p className="text-sm text-fgmuted">
        No KPI evaluation has been assigned to {fullName(employee)} for {activeCycle?.name ?? 'the active period'}.
      </p>);
  }

  return (
    <>
      <section>
        <div className="mb-2 flex items-center justify-between gap-3">
          <div>
            <h3 className="mono-label">Assigned criteria · {activeCycle?.name}</h3>
            <p className="mt-1 text-xs text-fgmuted">{evaluation.templateName}</p>
          </div>
          <StatusPill status={evaluation.status} />
        </div>

        {locked &&
        <p className="mb-3 flex items-center gap-1.5 rounded border border-line bg-panel2 px-3 py-2 text-xs text-fgmuted">
          <LockIcon size={12} /> This evaluation is approved and locked against ordinary edits.
        </p>
        }

        {editable ?
        <div className="space-y-3">
            {myCriteria.map((criterion) =>
          <ScoreFields
            key={criterion.id}
            idPrefix={criterion.id}
            criterion={criterion}
            form={forms[criterion.id] ?? toForm(criterion)}
            onChange={(form) => setForms((prev) => ({ ...prev, [criterion.id]: form }))} />
          )}
            {error && <p className="text-sm text-danger">{error}</p>}
            <div className="flex justify-end gap-2">
              <Button size="small" variant="secondary" onClick={() => save(false)}>
                Save draft
              </Button>
              <Button size="small" onClick={() => save(true)}>
                Submit assigned criteria
              </Button>
            </div>
          </div> :

        <p className="rounded border border-line bg-panel2 px-3 py-2 text-sm text-fgmuted">
          {myCriteria.length ? 'Your assigned criteria are submitted.' : 'No KPI criteria are assigned to you for this employee.'}
        </p>
        }
      </section>

      {visibleCriteria.length > 0 &&
      <section className="mt-6">
          <h3 className="mono-label mb-2">{canCorrect ? 'Criterion record' : 'Your criterion record'}</h3>
          <ul className="space-y-2">
            {visibleCriteria.map((criterion) =>
          <li key={criterion.id}>
                {revisingId === criterion.id ?
            <div className="rounded border border-linestrong p-3">
                    <ScoreFields
                idPrefix={`rev-${criterion.id}`}
                criterion={criterion}
                form={reviseForm}
                onChange={setReviseForm} />
                    <label htmlFor="revise-reason" className="mt-3 block text-sm font-medium text-fg">
                      Reason for correction
                    </label>
                    <input
                id="revise-reason"
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder="Recorded in the audit log"
                className="mt-1 h-9 w-full rounded border border-line bg-surface px-2.5 text-sm text-fg placeholder:text-fgsubtle" />
                    {reviseError && <p className="mt-2 text-sm text-danger">{reviseError}</p>}
                    <div className="mt-3 flex justify-end gap-2">
                      <Button size="small" variant="secondary" onClick={() => setRevisingId(null)}>
                        Cancel
                      </Button>
                      <Button size="small" onClick={revise}>
                        Save correction
                      </Button>
                    </div>
                  </div> :

            <EntryCard
              criterion={criterion}
              actions={
              canCorrect &&
              <Button
                size="small"
                variant="secondary"
                onClick={() => {
                  setRevisingId(criterion.id);
                  setReviseForm(toForm(criterion));
                  setReason('');
                  setReviseError('');
                }}>
                {can('approve') && !can('manage') ? 'Adjust score' : 'Correct score'}
              </Button>
              } />
            }
              </li>
          )}
          </ul>
        </section>
      }

      {employeeHistory.length > 0 &&
      <section className="mt-6">
          <h3 className="mono-label mb-2">Published results</h3>
          <ul className="space-y-1.5">
            {employeeHistory.map((entry) => {
            const band = bandById(entry.bandId);
            const cycle = cycles.find((item) => item.id === entry.cycleId);
            return (
              <li key={entry.id} className="flex items-center gap-2 rounded border border-line px-3 py-2">
                  <span className="text-sm text-fg">{cycle?.name ?? entry.cycleId}</span>
                  <span className="ml-auto font-mono text-sm text-fg">{entry.finalScore ?? '—'}%</span>
                  {band && <StatusPill status={band.label} tone={band.tone} />}
                </li>);
          })}
          </ul>
        </section>
      }
    </>);
}
