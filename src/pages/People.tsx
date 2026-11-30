import { PageHeader } from '../components/common/PageHeader';
import { EmployeesTab } from './admin/EmployeesTab';
import { OrgTab } from './admin/OrgTab';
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

export function DepartmentManagementPage() {
  return (
    <>
      <PageHeader
        breadcrumb={['People & organization', 'Department management']}
        title="Department management"
        description="Teams and the departments that belong to them. Employees are placed in a department." />
      <OrgTab />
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
