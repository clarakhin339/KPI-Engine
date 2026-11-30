import { StatusPill } from '../common/StatusPill';
import { useApp } from '../../lib/store';
import { bandFor, isValidScore, MIN_SCORE } from '../../lib/scoring';
import type { KpiEvaluationCriterion } from '../../lib/types';
import { formatDate, today } from '../../lib/utils';

export interface ScoreForm {
  score: string;
  comment: string;
}

export function toForm(criterion: KpiEvaluationCriterion): ScoreForm {
  return {
    score: criterion.score === null ? '' : String(criterion.score),
    comment: criterion.comment
  };
}

export function toInput(form: ScoreForm) {
  return {
    score: form.score.trim() === '' ? NaN : Number(form.score),
    comment: form.comment
  };
}

export function ScoreFields({
  idPrefix,
  criterion,
  form,
  onChange
}: {idPrefix: string;criterion: KpiEvaluationCriterion;form: ScoreForm;onChange: (form: ScoreForm) => void;}) {
  const { bands } = useApp();
  const score = toInput(form).score;
  const percent = isValidScore(score, criterion.maxMarks) ? score / criterion.maxMarks * 100 : NaN;
  const band = Number.isFinite(percent) ? bandFor(bands, Math.round(percent * 10) / 10) : undefined;

  return (
    <div className="space-y-3 rounded border border-line p-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <label htmlFor={`${idPrefix}-score`} className="text-sm font-medium text-fg">
            {criterion.name}
          </label>
          <p className="mt-0.5 text-xs text-fgmuted">{criterion.description}</p>
        </div>
        <span className="font-mono text-xs text-fgmuted">Max {criterion.maxMarks}</span>
      </div>

      <div className="mt-1 flex items-center gap-3">
        <input
          id={`${idPrefix}-score`}
          type="number"
          inputMode="decimal"
          min={MIN_SCORE}
          max={criterion.maxMarks}
          value={form.score}
          onChange={(e) => onChange({ ...form, score: e.target.value })}
          className="h-10 w-28 rounded border border-line bg-surface px-2.5 font-mono text-lg text-fg" />
        {band ?
        <StatusPill status={band.label} tone={band.tone} /> :
        <span className="text-xs text-fgsubtle">Band preview appears here</span>}
      </div>

      <div>
        <label htmlFor={`${idPrefix}-comment`} className="text-sm font-medium text-fg">
          Comment
        </label>
        <textarea
          id={`${idPrefix}-comment`}
          rows={3}
          value={form.comment}
          onChange={(e) => onChange({ ...form, comment: e.target.value })}
          placeholder="What supports this score?"
          className="mt-1 w-full rounded border border-line bg-surface p-2.5 text-sm text-fg placeholder:text-fgsubtle" />
        <p className="mt-1 font-mono text-2xs text-fgsubtle">
          Comment date: {formatDate(today())} (recorded automatically)
        </p>
      </div>
    </div>);
}
