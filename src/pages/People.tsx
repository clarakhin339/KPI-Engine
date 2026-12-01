import { PageHeader } from '../components/common/PageHeader';
import { EmployeesTab } from './admin/EmployeesTab';
import { DepartmentsSection, TeamsSection } from './admin/OrgTab';
import { RanksTab } from './admin/RanksTab';

export function EmployeeManagementPage() {
  return (
    <>
      <PageHeader
        breadcrumb={['People & organization', 'Employee management']}
        title="Employee management"
        description="Add, edit, import and deactivate employees. New employees become available in Admin → Evaluation setup, where they are assigned a KPI template and evaluators for scoring." />
      <EmployeesTab />
    </>);
}

export function TeamManagementPage() {
  return (
    <>
      <PageHeader
        breadcrumb={['People & organization', 'Team management']}
        title="Team management"
        description="Company teams / divisions. Departments belong to a team." />
      <TeamsSection />
    </>);
}

export function DepartmentManagementPage() {
  return (
    <>
      <PageHeader
        breadcrumb={['People & organization', 'Department management']}
        title="Department management"
        description="Departments belong to one team. Employees are placed in a department." />
      <DepartmentsSection />
    </>);
}

export function PositionManagementPage() {
  return (
    <>
      <PageHeader
        breadcrumb={['People & organization', 'Position management']}
        title="Position management"
        description="Job positions and ranks. KPI templates are defined per position and rank." />
      <RanksTab />
    </>);
}
