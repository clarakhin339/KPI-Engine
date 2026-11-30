import { Link } from 'react-router-dom';
import { BellRingIcon, ClipboardListIcon, GaugeIcon, ShieldCheckIcon, UsersIcon } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { PageHeader } from '../components/common/PageHeader';
import { StatCard } from '../components/common/StatCard';
import { Panel } from '../components/common/Panel';
import { ScoreBar, StatusPill } from '../components/common/StatusPill';
import { Button } from '../components/ui/Button';
import {
  criteriaForEvaluator,
  criteriaForGroup,
  eligibleForCycle,
  evaluatorGroupLabel,
  REQUIRED_EVALUATOR_GROUPS
} from '../lib/kpi';
import { scoringLabel } from '../lib/permissions';
import { useApp } from '../lib/store';
import { formatDate } from '../lib/utils';

const axisProps = {
  stroke: 'var(--fg-subtle)',
  fontSize: 11,
  tickLine: false,
  axisLine: { stroke: 'var(--line)' }
};

const tooltipStyle = {
  backgroundColor: 'var(--surface)',
  border: '1px solid var(--line)',
  borderRadius: 6,
  fontSize: 12,
  color: 'var(--fg)'
};

function CompletionGauge({ pct }: { pct: number }) {
  const radius = 52;
  const circumference = Math.PI * radius;
  return (
    <div className="flex flex-col items-center">
      <svg viewBox="0 0 140 80" className="w-full max-w-[200px]">
        <path
          d="M 18 74 A 52 52 0 0 1 122 74"
          fill="none"
          stroke="var(--accent-soft)"
          strokeWidth="12"
          strokeLinecap="round"
        />
        <path
          d="M 18 74 A 52 52 0 0 1 122 74"
          fill="none"
          stroke="var(--info)"
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={`${(pct / 100) * circumference} ${circumference}`}
        />
        <text
          x="70"
          y="66"
          textAnchor="middle"
          className="fill-current text-fg"
          style={{ fontSize: 20, fontWeight: 600 }}
        >
          {pct}%
        </text>
      </svg>
      <p className="mono-label mt-1">criteria submitted</p>
    </div>
  );
}

export function DashboardPage() {
  const {
    me,
    can,
    access,
    activeCycle,
    kpiEvaluations,
    myKpiEvaluations,
    employees,
    teams,
    nameOf,
    notify,
    pushToast
  } = useApp();

  const periodEvaluations = kpiEvaluations.filter((evaluation) => evaluation.cycleId === activeCycle?.id);
  const myActive = myKpiEvaluations.filter((evaluation) => evaluation.cycleId === activeCycle?.id);
  const myDone = myActive.filter(
    (evaluation) => criteriaForEvaluator(evaluation, me.id).every((criterion) => criterion.status === 'submitted')
  );
  const myTodo = myActive.filter((evaluation) => !myDone.includes(evaluation));

  const allCriteria = periodEvaluations.flatMap((evaluation) => evaluation.criteria);
  const submittedCriteria = allCriteria.filter((criterion) => criterion.status === 'submitted');
  const eligible = activeCycle ? employees.filter((employee) => eligibleForCycle(employee, activeCycle)) : [];
  const missingSetup = eligible.filter(
    (employee) => !periodEvaluations.some((evaluation) => evaluation.employeeId === employee.id)
  );
  const readyForReview = periodEvaluations.filter(
    (evaluation) => evaluation.status === 'all-completed' || evaluation.status === 'management-review'
  );
  const approved = periodEvaluations.filter(
    (evaluation) => evaluation.status === 'approved' || evaluation.status === 'closed'
  );
  const waiting = Array.from(new Set(allCriteria.filter((criterion) => criterion.status !== 'submitted').map((criterion) => criterion.evaluatorId)))
    .map((evaluatorId) => ({
      evaluatorId,
      pending: allCriteria.filter((criterion) => criterion.evaluatorId === evaluatorId && criterion.status !== 'submitted').length
    }))
    .sort((a, b) => b.pending - a.pending);

  const completionPct = allCriteria.length ? Math.round((submittedCriteria.length / allCriteria.length) * 100) : 0;
  const daysLeft = activeCycle
    ? Math.max(0, Math.ceil((new Date(activeCycle.submissionDeadline).getTime() - Date.now()) / 86400000))
    : 0;
  const departmentProgress = teams.map((team) => {
    const criteria = periodEvaluations
      .filter((evaluation) => evaluation.teamId === team.id)
      .flatMap((evaluation) => evaluation.criteria);
    const done = criteria.filter((criterion) => criterion.status === 'submitted').length;
    return { name: team.name, submitted: done, pending: criteria.length - done };
  });

  const remind = (targets: typeof waiting) => {
    targets.forEach((target) => notify({
      type: 'reminder',
      title: 'Reminder: finish assigned KPI criteria',
      body: `${target.pending} criterion score${target.pending === 1 ? ' is' : 's are'} still waiting for you in ${activeCycle?.name}.`,
      employeeId: target.evaluatorId
    }));
    pushToast({
      title: targets.length === 1 ? `Reminder sent to ${nameOf(targets[0].evaluatorId)}` : `Reminder sent to ${targets.length} evaluators`,
      tone: 'success'
    });
  };

  const oversight = can('manage') || can('view_reports') || can('approve');

  return (
    <>
      <PageHeader
        breadcrumb={['My work', 'Dashboard']}
        title={`Welcome, ${me.firstName}`}
        description={
          activeCycle
            ? `${activeCycle.name} scoring is open until ${formatDate(activeCycle.submissionDeadline)}.`
            : 'No evaluation period is active right now.'
        }
        meta={activeCycle && <StatusPill status={`${activeCycle.name} · active`} tone="positive" />}
      />

      {!activeCycle && (
        <Panel dashed>
          <p className="py-6 text-center text-sm text-fgmuted">
            Evaluation is closed.{' '}
            {can('manage')
              ? <Link to="/cycles" className="text-fg underline underline-offset-2">Activate the next period</Link>
              : 'You will be notified when HR activates the next period.'}
          </p>
        </Panel>
      )}

      {activeCycle && can('score') && (
        <Panel
          title="Your KPI scoring"
          description={scoringLabel(access, me)}
          className="mb-4"
          actions={
            <Link to="/score">
              <Button size="small">{myTodo.length > 0 ? 'Continue scoring' : 'Review my scores'}</Button>
            </Link>
          }
        >
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <p className="text-sm text-fg">
              <span className="font-mono text-2xl font-semibold">{myDone.length}</span>
              <span className="text-fgmuted"> / {myActive.length} evaluations submitted</span>
            </p>
            <div className="min-w-[160px] flex-1">
              <ScoreBar
                value={myDone.length}
                max={Math.max(1, myActive.length)}
                tone={myTodo.length === 0 ? 'positive' : 'info'}
                showValue={false}
              />
            </div>
          </div>
          {myTodo.length > 0 && (
            <p className="mt-3 text-sm text-fgmuted">
              Still to submit: {myTodo.slice(0, 6).map((evaluation) => evaluation.employeeName).join(', ')}
              {myTodo.length > 6 && ` and ${myTodo.length - 6} more`}
            </p>
          )}
        </Panel>
      )}

      {activeCycle && oversight && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Eligible employees" value={String(eligible.length)} hint={`${periodEvaluations.length} evaluations assigned`} icon={<UsersIcon size={15} />} />
            <StatCard label="Criteria submitted" value={`${submittedCriteria.length} / ${allCriteria.length}`} hint="across all evaluator groups" icon={<ClipboardListIcon size={15} />} />
            <StatCard label="Ready for Management" value={String(readyForReview.length)} hint="all required groups submitted" icon={<GaugeIcon size={15} />} />
            <StatCard label="Final approvals" value={String(approved.length)} hint="approved and locked" icon={<ShieldCheckIcon size={15} />} />
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-3">
            <Panel title="Cycle completion" description="Overall scoring pace this period">
              <CompletionGauge pct={completionPct} />
              <div className="mt-3 grid grid-cols-2 gap-2 border-t border-line pt-3 text-center">
                <div>
                  <p className="font-mono text-sm text-fg">{submittedCriteria.length} / {allCriteria.length}</p>
                  <p className="mono-label">criteria</p>
                </div>
                <div>
                  <p className="font-mono text-sm text-fg">{daysLeft}</p>
                  <p className="mono-label">days left</p>
                </div>
              </div>
            </Panel>

            <Panel
              title="Department progress"
              description="Submitted vs pending criteria per department"
              className="xl:col-span-2"
            >
              <div className="w-full" style={{ height: 264 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={departmentProgress} margin={{ top: 4, right: 16, left: -16, bottom: 0 }}>
                    <CartesianGrid stroke="var(--line)" strokeDasharray="3 3" vertical={false} />
                    <XAxis
                      dataKey="name"
                      interval={0}
                      angle={-18}
                      textAnchor="end"
                      height={52}
                      {...axisProps} />
                    
                    <YAxis type="number" allowDecimals={false} {...axisProps} />
                    <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'var(--accent-soft)' }} />
                    <Legend wrapperStyle={{ fontSize: 11, color: 'var(--fg-muted)' }} />
                    <Bar dataKey="submitted" name="Submitted" stackId="a" fill="var(--info)" />
                    <Bar dataKey="pending" name="Pending" stackId="a" fill="var(--warning)" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Panel>
          </div>

          {missingSetup.length > 0 && (
            <Panel className="mt-4 border-warning/40" title="Missing evaluation setup" description="Eligible employees without a KPI template and evaluator snapshot">
              <p className="text-sm text-fgmuted">
                {missingSetup.slice(0, 8).map((employee) => `${employee.firstName} ${employee.lastName}`).join(', ')}
                {missingSetup.length > 8 && ` and ${missingSetup.length - 8} more`}
              </p>
            </Panel>
          )}

          <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-3">
            <Panel
              title="Completion gate by department"
              description="Team Lead, PM and HR must all submit before Management Review"
              className="xl:col-span-2"
              bodyClassName="p-0"
            >
              <div className="overflow-x-auto">
                <table className="w-full min-w-[520px] border-collapse">
                  <thead>
                    <tr className="border-b border-line bg-surface2">
                      <th className="px-4 py-2 text-left mono-label">Department</th>
                      {REQUIRED_EVALUATOR_GROUPS.map((group) => (
                        <th key={group} className="px-4 py-2 text-left mono-label">{evaluatorGroupLabel(group)}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {teams.map((team) => {
                      const rows = periodEvaluations.filter((evaluation) => evaluation.teamId === team.id);
                      if (!rows.length) return null;
                      return (
                        <tr key={team.id} className="border-b border-line last:border-0">
                          <td className="px-4 py-2.5 text-sm text-fg">{team.name}</td>
                          {REQUIRED_EVALUATOR_GROUPS.map((group) => {
                            const criteria = rows.flatMap((evaluation) => criteriaForGroup(evaluation, group));
                            const done = criteria.filter((criterion) => criterion.status === 'submitted').length;
                            return (
                              <td key={group} className="px-4 py-2.5">
                                {criteria.length
                                  ? <>
                                      <p className="font-mono text-xs text-fgmuted">{done} / {criteria.length}</p>
                                      <ScoreBar value={done} max={criteria.length} tone={done === criteria.length ? 'positive' : 'info'} showValue={false} />
                                    </>
                                  : <span className="text-sm text-fgsubtle">—</span>}
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Panel>

            <Panel
              title="Waiting on"
              description="Evaluators with criteria still to submit"
              actions={
                waiting.length > 0 && (
                  <Button size="small" variant="secondary" leftIcon={<BellRingIcon size={13} />} onClick={() => remind(waiting)}>
                    Remind all
                  </Button>
                )
              }
            >
              {waiting.length === 0
                ? <p className="py-6 text-center text-sm text-fgmuted">Every evaluator has finished.</p>
                : (
                  <ul className="space-y-2">
                    {waiting.map((target) => (
                      <li key={target.evaluatorId} className="flex items-center gap-2.5 rounded border border-line p-2.5">
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm text-fg">{nameOf(target.evaluatorId)}</span>
                          <span className="block truncate font-mono text-2xs text-fgsubtle">
                            <span className="text-warning">{target.pending} pending criteria</span>
                          </span>
                        </span>
                        <Button size="small" variant="tertiary" onClick={() => remind([target])}>Remind</Button>
                      </li>
                    ))}
                  </ul>
                )}
            </Panel>
          </div>
        </>
      )}
    </>
  );
}