import { PageHeader } from '../components/common/PageHeader';
import { Panel } from '../components/common/Panel';
import { StatusPill } from '../components/common/StatusPill';
import { EntryCard } from '../components/evaluation/EntryCard';
import { useApp } from '../lib/store';
import { formatDate, formatDateTime } from '../lib/utils';

export function MyResultsPage() {
  const { me, cycles, activeCycle, kpiEvaluations, bandById, nameOf } = useApp();

  const published = kpiEvaluations.
  filter((evaluation) => evaluation.employeeId === me.id && (evaluation.status === 'approved' || evaluation.status === 'closed')).
  sort((a, b) => (cycles.find((cycle) => cycle.id === b.cycleId)?.startDate ?? '').localeCompare(
    cycles.find((cycle) => cycle.id === a.cycleId)?.startDate ?? ''
  ));

  return (
    <>
      <PageHeader
        breadcrumb={['My work', 'My results']}
        title="My results"
        description="Your approved KPI score, rating and criterion comments. Only final approved results are shown here." />

      {activeCycle &&
      <Panel dashed className="mb-4">
          <div className="flex flex-wrap items-center gap-3">
            <StatusPill status={activeCycle.name} tone="info" />
            <p className="text-sm text-fgmuted">
              The current KPI evaluation is in progress. It appears here after all evaluator groups submit and Management gives final approval.
            </p>
          </div>
        </Panel>
      }

      {published.length === 0 &&
      <Panel>
          <p className="py-8 text-center text-sm text-fgmuted">No approved results yet.</p>
        </Panel>
      }

      <div className="space-y-4">
        {published.map((evaluation) => {
          const cycle = cycles.find((item) => item.id === evaluation.cycleId);
          const band = bandById(evaluation.bandId);
          return (
            <Panel
              key={evaluation.id}
              title={cycle?.name ?? evaluation.templateName}
              description={cycle ? `${formatDate(cycle.startDate)} – ${formatDate(cycle.endDate)} · ${evaluation.templateName}` : evaluation.templateName}
              actions={band && <StatusPill status={band.label} tone={band.tone} />}>
              <div className="flex flex-wrap items-end gap-x-8 gap-y-2">
                <div>
                  <p className="mono-label">Final score</p>
                  <p className="mt-1 font-mono text-3xl font-semibold text-fg">
                    {evaluation.finalScore ?? '—'}
                    <span className="text-base font-normal text-fgsubtle"> / 100</span>
                  </p>
                </div>
                <div>
                  <p className="mono-label">Raw marks</p>
                  <p className="mt-1 font-mono text-xl text-fg">{evaluation.finalMarks ?? '—'} / {evaluation.totalMarks}</p>
                </div>
                {evaluation.discretionaryBonus !== null &&
              <div>
                    <p className="mono-label">Additional bonus</p>
                    <p className="mt-1 font-mono text-xl text-fg">{evaluation.discretionaryBonus}</p>
                  </div>
              }
                <p className="pb-1 text-sm text-fgmuted">
                  Approved by {nameOf(evaluation.approvedById)}
                  {evaluation.approvedAt && ` · ${formatDateTime(evaluation.approvedAt)}`}
                </p>
                {band &&
              <div className="w-full">
                    <p className="mono-label">Entitlements</p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {band.benefit && <StatusPill status={band.benefit} tone="positive" />}
                      {band.kpiBonus && <StatusPill status="KPI reward bonus" tone="info" />}
                      {band.salaryIncrease && <StatusPill status="Salary increase" tone="info" />}
                      {band.promotion && <StatusPill status="Promotion" tone="info" />}
                      {!band.benefit && !band.kpiBonus && !band.salaryIncrease && !band.promotion &&
                    <span className="text-sm text-fgmuted">None at this rating.</span>}
                    </div>
                  </div>
              }
              </div>

              <ul className="mt-4 space-y-2 border-t border-line pt-4">
                {evaluation.criteria.map((criterion) =>
              <li key={criterion.id}><EntryCard criterion={criterion} /></li>
              )}
              </ul>
            </Panel>);
        })}
      </div>
    </>);
}
