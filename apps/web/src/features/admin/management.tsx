import { useLocation } from 'react-router-dom';
import { useSnapshot } from '@/app/providers/data';
import { PageHeading } from '@/components/common';
import { ErrorMessage, Loading } from '@/components/feedback';
import { QueueTable } from '@/features/staff/workspace';
import { ServiceManagementPage } from './service-management';
import { SettingsPage, QRCodesPage } from './settings-qr';
function QueuesPage() {
  const { data, error, isLoading } = useSnapshot();
  return (
    <>
      <PageHeading
        eyebrow="LIVE OPERATIONS"
        title="A place for everyone."
        description="All active tickets, in the order they joined."
      />
      {isLoading ? (
        <Loading />
      ) : error || !data ? (
        <ErrorMessage error={error || Error('Unable to load queues.')} />
      ) : (
        <QueueTable data={data} />
      )}
    </>
  );
}
export function ManagementPage() {
  const section = useLocation().pathname.split('/').at(-1);
  if (section === 'settings') return <SettingsPage />;
  if (section === 'qr-codes') return <QRCodesPage />;
  if (section === 'queues') return <QueuesPage />;
  return <ServiceManagementPage />;
}
