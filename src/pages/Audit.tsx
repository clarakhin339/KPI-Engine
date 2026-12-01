import { PageHeader } from '../components/common/PageHeader';
import { AuditTab } from './admin/AuditTab';

export function AuditPage() {
  return (
    <>
      <PageHeader
        breadcrumb={['HR & management', 'Audit log']}
        title="Audit log"
        description="Record of sign-ins, configuration changes, score submissions and revisions." />
      <AuditTab />
    </>);

}
