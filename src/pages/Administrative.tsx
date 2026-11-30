import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FileText, FolderLock, Users } from 'lucide-react';
import { AccessRestricted } from '../components/common/AccessRestricted';
import { Tabs, type TabOption } from '../components/common/Tabs';
import { DocumentsTab } from '../features/documents/DocumentsTab';
import { MembersTab } from '../features/members/MembersTab';
import { OfficialRecordsTab } from '../features/official-records/OfficialRecordsTab';
import { useAuth } from '../hooks/useAuth';

type AdminTab = 'members' | 'records' | 'documents';

const ADMIN_TABS: TabOption<AdminTab>[] = [
  { id: 'members', label: 'Members', icon: <Users className="h-4 w-4" /> },
  { id: 'records', label: 'Official Records', icon: <FileText className="h-4 w-4" /> },
  { id: 'documents', label: 'Documents', icon: <FolderLock className="h-4 w-4" /> },
];

export default function Administrative() {
  const { can } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const paramTab = searchParams.get('tab');
  const initialTab: AdminTab =
    paramTab === 'records' || paramTab === 'documents' ? paramTab : 'members';

  const [activeTab, setActiveTab] = useState<AdminTab>(initialTab);
  const openNewAction = searchParams.get('action') === 'new';

  useEffect(() => {
    if (paramTab === 'members' || paramTab === 'records' || paramTab === 'documents') {
      setActiveTab(paramTab);
    }
  }, [paramTab]);

  if (!can('can_access_admin')) {
    return <AccessRestricted sectionName="Administrative" />;
  }

  const handleTabChange = (tab: AdminTab) => {
    setActiveTab(tab);
    setSearchParams({ tab }, { replace: true });
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-ink-900">Administrative</h1>
        <p className="text-sm text-ink-600 mt-1">
          Manage church members, baptism/wedding/funeral registries, and private administrative documents.
        </p>
      </div>

      <Tabs
        tabs={ADMIN_TABS}
        activeTab={activeTab}
        onChange={handleTabChange}
        ariaLabel="Administrative sections"
      />

      {activeTab === 'members' ? (
        <MembersTab openNewSignal={openNewAction && activeTab === 'members'} />
      ) : activeTab === 'records' ? (
        <OfficialRecordsTab openNewSignal={openNewAction && activeTab === 'records'} />
      ) : (
        <DocumentsTab />
      )}
    </div>
  );
}
