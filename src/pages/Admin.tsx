import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { PageHeader } from '../components/common/PageHeader';
import { TabBar } from '../components/common/TabBar';
import { useApp } from '../lib/store';
import { AuditTab } from './admin/AuditTab';
import { BandsTab } from './admin/BandsTab';
import { CriteriaTab } from './admin/CriteriaTab';
import { EvaluationSetupTab } from './admin/EvaluationSetupTab';
import { RolesTab } from './admin/RolesTab';
import { SettingsTab } from './admin/SettingsTab';
import { TemplatesTab } from './admin/TemplatesTab';

const TABS = [
{ id: 'roles', label: 'Roles & assignments' },
{ id: 'criteria', label: 'KPI criteria' },
{ id: 'templates', label: 'KPI templates' },
{ id: 'evaluation-setup', label: 'Evaluation setup' },
{ id: 'bands', label: 'Score bands' },
{ id: 'audit', label: 'Audit log' },
{ id: 'settings', label: 'Settings' }];


export function AdminPage() {
  const { tab } = useParams();
  const navigate = useNavigate();
  const { roles, criteria, templates, kpiEvaluations, auditLogs } = useApp();

  const moved: Record<string, string> = { employees: '/employees', organization: '/departments', ranks: '/positions' };
  if (tab && moved[tab]) return <Navigate to={moved[tab]} replace />;
  const active = TABS.some((t) => t.id === tab) ? (tab as string) : 'roles';
  if (!tab) return <Navigate to="/admin/roles" replace />;

  const counts: Record<string, number> = {
    roles: roles.length,
    criteria: criteria.length,
    templates: templates.length,
    'evaluation-setup': kpiEvaluations.length,
    audit: auditLogs.length
  };

  return (
    <>
      <PageHeader
        breadcrumb={['Administration', TABS.find((t) => t.id === active)?.label ?? '']}
        title="Admin"
        description="Reference data and configuration for the evaluation process. All changes are audited." />
      

      <TabBar
        tabs={TABS.map((t) => ({ ...t, count: counts[t.id] }))}
        active={active}
        onChange={(id) => navigate(`/admin/${id}`)} />
      

      {active === 'roles' && <RolesTab />}
      {active === 'criteria' && <CriteriaTab />}
      {active === 'templates' && <TemplatesTab />}
      {active === 'evaluation-setup' && <EvaluationSetupTab />}
      {active === 'bands' && <BandsTab />}
      {active === 'audit' && <AuditTab />}
      {active === 'settings' && <SettingsTab />}
    </>);

}
