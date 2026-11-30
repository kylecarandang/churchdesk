import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CalendarClock, CalendarDays, HandHeart } from 'lucide-react';
import { AccessRestricted } from '../components/common/AccessRestricted';
import { Tabs, type TabOption } from '../components/common/Tabs';
import { EventsTab } from '../features/events/EventsTab';
import { SchedulesTab } from '../features/events/SchedulesTab';
import { VolunteerAssignmentsTab } from '../features/events/VolunteerAssignmentsTab';
import { useAuth } from '../hooks/useAuth';

type OperationsTab = 'events' | 'schedules' | 'volunteers';

const OPERATIONS_TABS: TabOption<OperationsTab>[] = [
  { id: 'events', label: 'Events', icon: <CalendarDays className="h-4 w-4" /> },
  { id: 'schedules', label: 'Church Schedules', icon: <CalendarClock className="h-4 w-4" /> },
  { id: 'volunteers', label: 'Volunteer Assignments', icon: <HandHeart className="h-4 w-4" /> },
];

export default function Operations() {
  const { can } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const canAccess = can('can_access_operations');

  const paramTab = searchParams.get('tab');
  const initialTab: OperationsTab =
    paramTab === 'schedules' || paramTab === 'volunteers' ? paramTab : 'events';

  const [activeTab, setActiveTab] = useState<OperationsTab>(initialTab);
  const openNewAction = searchParams.get('action') === 'new';

  useEffect(() => {
    if (paramTab === 'events' || paramTab === 'schedules' || paramTab === 'volunteers') {
      setActiveTab(paramTab);
    }
  }, [paramTab]);

  if (!canAccess) {
    return <AccessRestricted sectionName="Operations" />;
  }

  const handleTabChange = (tab: OperationsTab) => {
    setActiveTab(tab);
    setSearchParams({ tab }, { replace: true });
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-ink-900">Operations</h1>
        <p className="text-sm text-ink-600 mt-1">
          Coordinate worship services, prayer meetings, church events, and ministry volunteer assignments.
        </p>
      </div>

      <Tabs
        tabs={OPERATIONS_TABS}
        activeTab={activeTab}
        onChange={handleTabChange}
        ariaLabel="Operations sections"
      />

      {activeTab === 'events' ? (
        <EventsTab openNewSignal={openNewAction && activeTab === 'events'} />
      ) : activeTab === 'schedules' ? (
        <SchedulesTab />
      ) : (
        <VolunteerAssignmentsTab />
      )}
    </div>
  );
}
