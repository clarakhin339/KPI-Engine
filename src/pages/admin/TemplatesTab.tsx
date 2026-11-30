import { useState, type ChangeEvent } from 'react';
import { PlusIcon } from 'lucide-react';
import { DataTable } from '../../components/common/DataTable';
import { StatusPill } from '../../components/common/StatusPill';
import { Button } from '../../components/ui/Button';
import { Dialog, DialogContent, DialogFooter, DialogHeader } from '../../components/ui/Dialog';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { totalTemplateMarks } from '../../lib/kpi';
import { useApp } from '../../lib/store';
import type { KpiTemplate } from '../../lib/types';
import { uid } from '../../lib/utils';
import { removeById, upsert } from './shared';

export function TemplatesTab() {
  const {
    cycles,
    positions,
    ranks,
    criteria,
    templates,
    kpiEvaluations,
    setTemplates,
    logAction
  } = useApp();
  const [draft, setDraft] = useState<KpiTemplate | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState<KpiTemplate | null>(null);

  const activeCriteria = criteria.filter((criterion) => criterion.status === 'active');
  const open = (template: KpiTemplate, fresh: boolean) => {
    setDraft(template);
    setIsNew(fresh);
    setError('');
  };
  const blank = (): KpiTemplate => ({
    id: uid('tpl'),
    name: '',
    cycleId: cycles.find((cycle) => cycle.status !== 'closed')?.id ?? cycles[0]?.id ?? '',
    positionId: positions[0]?.id ?? '',
    rankId: ranks[0]?.id ?? '',
    status: 'draft',
    items: activeCriteria.map((criterion) => ({ criterionId: criterion.id, maxMarks: 0 }))
  });

  const save = () => {
    if (!draft) return;
    const cycle = cycles.find((cycle) => cycle.id === draft.cycleId);
    const position = positions.find((position) => position.id === draft.positionId);
    const rank = ranks.find((rank) => rank.id === draft.rankId);
    const items = draft.items.filter((item) => item.maxMarks > 0);
    if (!cycle || !position || !rank) return setError('Choose a period, position and rank.');
    if (!items.length) return setError('Set a maximum mark for at least one criterion.');
    if (items.some((item) => !Number.isFinite(item.maxMarks) || item.maxMarks <= 0)) {
      return setError('Maximum marks must be positive numbers.');
    }
    const name = draft.name.trim() || `${position.title} · ${rank.name} · ${cycle.name}`;
    upsert(setTemplates, { ...draft, name, items }, isNew);
    logAction(isNew ? 'Created KPI template' : 'Updated KPI template', 'KPI templates', name, 'warning');
    setDraft(null);
  };

  const remove = () => {
    if (!deleting) return;
    if (kpiEvaluations.some((evaluation) => evaluation.templateId === deleting.id)) {
      setDeleting(null);
      return;
    }
    removeById(setTemplates, deleting.id);
    logAction('Deleted KPI template', 'KPI templates', deleting.name, 'warning');
    setDeleting(null);
  };

  return (
    <section>
      <div className="mb-2 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-fg">KPI templates</h2>
          <p className="mt-0.5 text-xs text-fgmuted">
            Criteria and maximum marks by period, position and rank. Assignment snapshots these values.
          </p>
        </div>
        <Button size="small" leftIcon={<PlusIcon size={14} />} onClick={() => open(blank(), true)}>
          Add template
        </Button>
      </div>

      <DataTable
        rows={templates}
        rowKey={(template) => template.id}
        searchable
        searchValue={(template) => template.name}
        searchPlaceholder="Search KPI templates…"
        columns={[
        { key: 'name', header: 'Template', sortable: true, value: (template) => template.name },
        { key: 'period', header: 'Period', sortable: true, value: (template) => cycles.find((cycle) => cycle.id === template.cycleId)?.name ?? '' },
        { key: 'position', header: 'Position', sortable: true, value: (template) => positions.find((position) => position.id === template.positionId)?.title ?? '' },
        { key: 'rank', header: 'Rank', value: (template) => ranks.find((rank) => rank.id === template.rankId)?.name ?? '' },
        { key: 'criteria', header: 'Criteria', align: 'right', value: (template) => template.items.length },
        { key: 'total', header: 'Total marks', align: 'right', sortable: true, value: (template) => totalTemplateMarks(template.items) },
        { key: 'status', header: 'Status', render: (template) => <StatusPill status={template.status} /> }]
        }
        onRowClick={(template) => open(template, false)}
        emptyMessage="No KPI templates yet." />

      <Dialog isOpen={!!draft} onClose={() => setDraft(null)} size="lg">
        <DialogHeader>
          <h2 className="text-base font-semibold text-fg">{isNew ? 'Add KPI template' : 'Edit KPI template'}</h2>
        </DialogHeader>
        <DialogContent className="max-h-[70vh] overflow-y-auto">
          {draft &&
          <div className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Input label="Template name" value={draft.name} placeholder="Optional · generated from selections" onChange={(event: ChangeEvent<HTMLInputElement>) => setDraft({ ...draft, name: event.target.value })} />
                <Select label="Status" options={[{ value: 'draft', label: 'Draft' }, { value: 'active', label: 'Active' }, { value: 'archived', label: 'Archived' }]} value={draft.status} onChange={(value: unknown) => setDraft({ ...draft, status: value as KpiTemplate['status'] })} />
                <Select label="Evaluation period" options={cycles.filter((cycle) => cycle.status !== 'closed').map((cycle) => ({ value: cycle.id, label: cycle.name }))} value={draft.cycleId} onChange={(value: unknown) => setDraft({ ...draft, cycleId: value as string })} />
                <Select label="Position" searchable options={positions.map((position) => ({ value: position.id, label: position.title }))} value={draft.positionId} onChange={(value: unknown) => setDraft({ ...draft, positionId: value as string })} />
                <Select label="Rank" options={ranks.map((rank) => ({ value: rank.id, label: rank.name }))} value={draft.rankId} onChange={(value: unknown) => setDraft({ ...draft, rankId: value as string })} />
                <div className="rounded border border-line bg-panel2 px-3 py-2">
                  <p className="mono-label">Total marks</p>
                  <p className="mt-1 font-mono text-lg text-fg">{totalTemplateMarks(draft.items)}</p>
                </div>
              </div>

              <div>
                <p className="mono-label mb-2">Criteria and maximum marks</p>
                <div className="space-y-2">
                  {criteria.map((criterion) => {
                  const item = draft.items.find((entry) => entry.criterionId === criterion.id);
                  const update = (maxMarks: number) => {
                    const items = item ?
                    draft.items.map((entry) => entry.criterionId === criterion.id ? { ...entry, maxMarks } : entry) :
                    [...draft.items, { criterionId: criterion.id, maxMarks }];
                    setDraft({ ...draft, items });
                  };
                  return (
                    <label key={criterion.id} className="grid grid-cols-[1fr_96px] items-center gap-3 rounded border border-line p-2.5">
                        <span>
                          <span className="flex items-center gap-2 text-sm text-fg">
                            <input
                            type="checkbox"
                            checked={!!item}
                            disabled={criterion.status === 'inactive' && !item}
                            onChange={(event) => setDraft({
                              ...draft,
                              items: event.target.checked ?
                              [...draft.items, { criterionId: criterion.id, maxMarks: 10 }] :
                              draft.items.filter((entry) => entry.criterionId !== criterion.id)
                            })} />
                            {criterion.name}
                            {criterion.status === 'inactive' && <StatusPill status="inactive" className="ml-2" />}
                          </span>
                          <span className="mt-0.5 block text-xs text-fgmuted">{criterion.description}</span>
                        </span>
                        <input
                          type="number"
                          min={0}
                          disabled={!item}
                          value={item?.maxMarks ?? ''}
                          onChange={(event) => update(Number(event.target.value))}
                          className="h-9 rounded border border-line bg-surface px-2 font-mono text-sm text-fg disabled:opacity-40" />
                      </label>);
                })}
                </div>
              </div>
              {error && <p className="text-sm text-danger">{error}</p>}
            </div>
          }
        </DialogContent>
        <DialogFooter>
          {draft && !isNew &&
          <Button variant="secondary" onClick={() => setDeleting(draft)}>
              Delete
            </Button>
          }
          <Button variant="secondary" onClick={() => setDraft(null)}>Cancel</Button>
          <Button onClick={save}>Save template</Button>
        </DialogFooter>
      </Dialog>

      <Dialog isOpen={!!deleting} onClose={() => setDeleting(null)}>
        <DialogHeader>
          <h2 className="text-base font-semibold text-fg">Delete template</h2>
        </DialogHeader>
        <DialogContent>
          <p className="text-sm text-fgmuted">
            {deleting && kpiEvaluations.some((evaluation) => evaluation.templateId === deleting.id) ?
            'This template has already been assigned and cannot be deleted.' :
            `Delete ${deleting?.name}? Employee snapshots are not affected.`}
          </p>
        </DialogContent>
        <DialogFooter>
          <Button variant="secondary" onClick={() => setDeleting(null)}>Cancel</Button>
          {deleting && !kpiEvaluations.some((evaluation) => evaluation.templateId === deleting.id) &&
          <Button variant="destructive" onClick={remove}>Delete</Button>
          }
        </DialogFooter>
      </Dialog>
    </section>);
}
