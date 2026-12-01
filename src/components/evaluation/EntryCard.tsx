import React from 'react';
import { StatusPill } from '../common/StatusPill';
import { evaluatorGroupLabel } from '../../lib/kpi';
import { useApp } from '../../lib/store';
import type { KpiEvaluationCriterion } from '../../lib/types';
import { cn, formatDate, formatDateTime } from '../../lib/utils';

export function EntryCard({
  criterion,
  actions
}: {criterion: KpiEvaluationCriterion;actions?: React.ReactNode;}) {
  const { nameOf } = useApp();
  const revised = criterion.revisions[0];
  return (
    <div className={cn('rounded border border-line p-3', criterion.status === 'submitted' && 'border-l-4 border-l-positive')}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-2xs uppercase tracking-wider text-fgmuted">
          {criterion.name}{criterion.evaluatorGroup ? ` · ${evaluatorGroupLabel(criterion.evaluatorGroup)}` : ''}
        </span>
        <span className="truncate text-xs text-fgmuted">{nameOf(criterion.evaluatorId)}</span>
        <StatusPill status={criterion.status} />
        <span className="ml-auto font-mono text-base font-medium text-fg">
          {criterion.score ?? '—'} / {criterion.maxMarks}
        </span>
      </div>
      <p className="mt-2 whitespace-pre-wrap text-sm text-fg">{criterion.comment || '—'}</p>
      <p className="mt-1.5 font-mono text-2xs text-fgsubtle">
        {criterion.submittedAt ? `Submitted ${formatDateTime(criterion.submittedAt)}` : `Last saved ${formatDateTime(criterion.lastModified)}`}
        {revised && ` · revised by ${nameOf(revised.actorId)} on ${formatDate(revised.at)}`}
      </p>
      {actions && <div className="mt-2">{actions}</div>}
    </div>);
}
