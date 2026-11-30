import { useMemo, useState } from 'react';
import { Trash2Icon } from 'lucide-react';
import { DataTable } from '../../components/common/DataTable';
import { StatusPill } from '../../components/common/StatusPill';
import { Button } from '../../components/ui/Button';
import { Select } from '../../components/ui/Select';
import {
  criteriaForGroup,
  eligibleForCycle,
  evaluatorGroupLabel,
  evaluatorGroupStatus,
  REQUIRED_EVALUATOR_GROUPS
} from '../../lib/kpi';
import { useApp } from '../../lib/store';
import type { EmployeeKpiEvaluation, EvaluatorGroup, ID } from '../../lib/types';
import { formatDate, fullName } from '../../lib/utils';

export function EvaluationSetupTab() {
  const {
    cycles,
    employees,
    templates,
    criteria,
    kpiEvaluations,
    activeCycle,
    evaluatorOptionsFor,
    assignEvaluation,
    removeEvaluation,
    rankById,
    positionById,
    pushToast
  } = useApp();
  const [cycleId, setCycleId] = useState(activeCycle?.id ?? cycles.find((cycle) => cycle.status !== 'closed')?.id ?? '');
  const [employeeId, setEmployeeId] = useState('');
  const [templateId, setTemplateId] = useState('');
  const [evaluators, setEvaluators] = useState<Record<ID, ID>>({});
  const [error, setError] = useState('');

  const cycle = cycles.find((item) => item.id === cycleId);
  const employee = employees.find((item) => item.id === employeeId);
  const template = templates.find((item) => item.id === templateId);
  const periodEvaluations = kpiEvaluations.filter((evaluation) => evaluation.cycleId === cycleId);
  const availableEmployees = employees.filter(
    (item) =>
    !item.external &&
    item.status === 'active' &&
    cycle &&
    eligibleForCycle(item, cycle) &&
    !periodEvaluations.some((evaluation) => evaluation.employeeId === item.id)
  );
  const periodTemplates = templates.filter(
    (item) => item.cycleId === cycleId && item.status === 'active'
  );
  const evaluatorChoices = useMemo(() => {
    const choices = new Map<string, {value: string;label: string;group: EvaluatorGroup;}>();
    REQUIRED_EVALUATOR_GROUPS.forEach((group) =>
    evaluatorOptionsFor(group, employee).forEach((evaluator) =>
    choices.set(`${evaluator.id}:${group}`, {
      value: evaluator.id,
      label: `${fullName(evaluator)} · ${evaluatorGroupLabel(group)}`,
      group
    })
    )
    );
    return Array.from(choices.values()).sort((a, b) => a.label.localeCompare(b.label));
  }, [employee, evaluatorOptionsFor]);

  const submit = () => {
    if (!cycle || !employee || !template) {
      setError('Choose a period, eligible employee and template.');
      return;
    }
    const failure = assignEvaluation({
      cycleId: cycle.id,
      employeeId: employee.id,
      templateId: template.id,
      evaluatorByCriterionId: evaluators
    });
    if (failure) {
      setError(failure);
      return;
    }
    setError('');
    setEmployeeId('');
    setTemplateId('');
    setEvaluators({});
    pushToast({ title: 'Evaluation assigned', description: `${fullName(employee)} · ${template.name}`, tone: 'success' });
  };

  return (
    <div className="space-y-8">
      <section className="rounded border border-line p-4">
        <div className="mb-4">
          <h2 className="text-sm font-semibold text-fg">Employee evaluation setup</h2>
          <p className="mt-0.5 text-xs text-fgmuted">
            Manually choose a period, eligible employee, template and one evaluator for every criterion.
          </p>
        </div>
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
          <Select
            label="Evaluation period"
            options={cycles.map((item) => ({ value: item.id, label: `${item.name} · ${item.status}` }))}
            value={cycleId}
            onChange={(value: unknown) => {
              setCycleId(value as string);
              setEmployeeId('');
              setTemplateId('');
              setEvaluators({});
              setError('');
            }} />
          <Select
            label="Eligible employee"
            searchable
            options={availableEmployees.map((item) => ({ value: item.id, label: `${fullName(item)} · ${item.employeeCode}` }))}
            value={employeeId}
            onChange={(value: unknown) => {
              setEmployeeId(value as string);
              setTemplateId('');
              setEvaluators({});
              setError('');
            }} />
          <Select
            label="KPI template"
            searchable
            options={periodTemplates.map((item) => ({ value: item.id, label: item.name }))}
            value={templateId}
            onChange={(value: unknown) => {
              setTemplateId(value as string);
              setEvaluators({});
              setError('');
            }} />
        </div>

        {employee &&
        <div className="mt-4 grid grid-cols-2 gap-3 rounded border border-line bg-panel2 p-3 sm:grid-cols-4">
            <div><p className="mono-label">Position</p><p className="mt-1 text-sm text-fg">{positionById(employee.positionId)?.title ?? '—'}</p></div>
            <div><p className="mono-label">Rank</p><p className="mt-1 text-sm text-fg">{rankById(employee.rankId)?.name ?? '—'}</p></div>
            <div><p className="mono-label">Eligibility</p><p className="mt-1 text-sm text-positive">4+ months</p></div>
            <div><p className="mono-label">Template total</p><p className="mt-1 font-mono text-sm text-fg">{template?.items.reduce((sum, item) => sum + item.maxMarks, 0) ?? '—'}</p></div>
          </div>
        }

        {template &&
        <div className="mt-4 space-y-2">
            <p className="mono-label">Evaluator assignment</p>
            {template.items.map((item) => {
            const criterion = criteria.find((entry) => entry.id === item.criterionId);
            return (
              <div key={item.criterionId} className="grid grid-cols-1 items-center gap-2 rounded border border-line p-3 sm:grid-cols-[1fr_90px_280px]">
                  <div>
                    <p className="text-sm font-medium text-fg">{criterion?.name}</p>
                    <p className="mt-0.5 text-xs text-fgmuted">{criterion?.description}</p>
                  </div>
                  <p className="font-mono text-xs text-fgmuted">Max {item.maxMarks}</p>
                  <Select
                    searchable
                    options={evaluatorChoices.map(({ value, label }) => ({ value, label }))}
                    value={evaluators[item.criterionId] ?? ''}
                    onChange={(value: unknown) => setEvaluators((prev) => ({ ...prev, [item.criterionId]: value as string }))} />
                </div>);
          })}
          </div>
        }

        {error && <p className="mt-3 text-sm text-danger">{error}</p>}
        <div className="mt-4 flex justify-end">
          <Button onClick={submit}>Create employee evaluation</Button>
        </div>
      </section>

      <section>
        <div className="mb-2">
          <h2 className="text-sm font-semibold text-fg">Assigned evaluations · {cycle?.name}</h2>
          <p className="mt-0.5 text-xs text-fgmuted">Template and evaluator selections are snapshotted for the period.</p>
        </div>
        <DataTable<EmployeeKpiEvaluation>
          rows={periodEvaluations}
          rowKey={(evaluation) => evaluation.id}
          searchable
          searchValue={(evaluation) => `${evaluation.employeeName} ${evaluation.templateName} ${evaluation.status}`}
          searchPlaceholder="Search assigned evaluations…"
          columns={[
          { key: 'employee', header: 'Employee', sortable: true, value: (evaluation) => evaluation.employeeName },
          { key: 'template', header: 'Template snapshot', value: (evaluation) => evaluation.templateName },
          { key: 'groups', header: 'Evaluator groups', render: (evaluation) =>
            <span className="flex flex-wrap gap-1">
                {REQUIRED_EVALUATOR_GROUPS.map((group) => {
                const count = criteriaForGroup(evaluation, group).length;
                return <StatusPill key={group} status={`${evaluatorGroupLabel(group)}: ${evaluatorGroupStatus(evaluation, group)}${count ? '' : ' · none'}`} />;
              })}
              </span>
          },
          { key: 'status', header: 'Status', render: (evaluation) => <StatusPill status={evaluation.status} /> },
          { key: 'created', header: 'Assigned', sortable: true, value: (evaluation) => evaluation.createdAt, render: (evaluation) => formatDate(evaluation.createdAt) },
          { key: 'actions', header: '', align: 'right', render: (evaluation) =>
            <Button
              size="small"
              variant="tertiary"
              aria-label={`Remove ${evaluation.employeeName}`}
              iconOnly={<Trash2Icon size={13} className="text-danger" />}
              onClick={(event) => {
                event.stopPropagation();
                const failure = removeEvaluation(evaluation.id);
                pushToast(
                  failure ?
                  { title: 'Cannot remove evaluation', description: failure, tone: 'danger' } :
                  { title: 'Evaluation removed', description: evaluation.employeeName, tone: 'success' }
                );
              }} />
          }]
          }
          emptyMessage="No evaluations assigned for this period." />
      </section>
    </div>);
}
