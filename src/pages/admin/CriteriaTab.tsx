import { CrudTable } from '../../components/common/CrudTable';
import { useApp } from '../../lib/store';
import type { KpiCriterion } from '../../lib/types';
import { uid } from '../../lib/utils';
import { nameTaken, removeById, upsert } from './shared';

export function CriteriaTab() {
  const { criteria, templates, kpiEvaluations, setCriteria, logAction } = useApp();

  return (
    <CrudTable<KpiCriterion>
      title="KPI criteria"
      description="Reusable performance areas. Maximum marks are set inside each period template."
      noun="criterion"
      rows={criteria}
      describe={(criterion) => criterion.name}
      blank={() => ({ id: uid('c'), name: '', description: '', status: 'active' })}
      columns={[
      { key: 'name', header: 'Criterion', sortable: true, value: (criterion) => criterion.name },
      { key: 'description', header: 'Description', value: (criterion) => criterion.description },
      { key: 'templates', header: 'Templates', align: 'right', value: (criterion) => templates.filter((template) => template.items.some((item) => item.criterionId === criterion.id)).length },
      { key: 'status', header: 'Status', value: (criterion) => criterion.status }]
      }
      fields={[
      { key: 'name', label: 'Criterion name' },
      { key: 'description', label: 'Description' },
      {
        key: 'status',
        label: 'Status',
        type: 'select',
        options: [{ value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' }]
      }]
      }
      onSave={(criterion, isNew) => {
        if (!criterion.name.trim()) return 'Criterion name is required.';
        if (nameTaken(criteria, criterion, (item) => item.name)) return 'A criterion with this name already exists.';
        upsert(setCriteria, { ...criterion, name: criterion.name.trim(), description: criterion.description.trim() }, isNew);
        logAction(isNew ? 'Created KPI criterion' : 'Updated KPI criterion', 'KPI criteria', criterion.name, isNew ? 'info' : 'warning');
        return null;
      }}
      onDelete={(criterion) => {
        if (templates.some((template) => template.items.some((item) => item.criterionId === criterion.id))) {
          return 'This criterion is used by a KPI template.';
        }
        if (kpiEvaluations.some((evaluation) => evaluation.criteria.some((item) => item.criterionId === criterion.id))) {
          return 'This criterion is used by an employee evaluation.';
        }
        removeById(setCriteria, criterion.id);
        logAction('Deleted KPI criterion', 'KPI criteria', criterion.name, 'warning');
        return null;
      }} />
  );
}
