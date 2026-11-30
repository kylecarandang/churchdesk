import { useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  LifeBuoy,
  MonitorSmartphone,
  Smartphone,
  Wrench,
} from 'lucide-react';
import { Button } from '../components/common/Button';
import { Card, CardHeader } from '../components/common/Card';
import { Tabs, type TabOption } from '../components/common/Tabs';
import {
  GETTING_STARTED_GUIDES,
  TECHNICAL_REQUIREMENTS,
  TROUBLESHOOTING_ITEMS,
} from '../data/helpGuides';
import { SupportRequestSection } from '../features/support/SupportRequestSection';
import { useInstallPrompt } from '../hooks/useInstallPrompt';

type HelpTab = 'getting_started' | 'setup' | 'troubleshooting' | 'request';

const HELP_TABS: TabOption<HelpTab>[] = [
  { id: 'getting_started', label: 'Getting Started', icon: <BookOpen className="h-4 w-4" /> },
  { id: 'setup', label: 'Technical Setup', icon: <MonitorSmartphone className="h-4 w-4" /> },
  { id: 'troubleshooting', label: 'Troubleshooting', icon: <Wrench className="h-4 w-4" /> },
  { id: 'request', label: 'Request Assistance', icon: <LifeBuoy className="h-4 w-4" /> },
];

export default function HelpSupport() {
  const [activeTab, setActiveTab] = useState<HelpTab>('getting_started');
  const [openFaqId, setOpenFaqId] = useState<string | null>(TROUBLESHOOTING_ITEMS[0].id);
  const { canInstall, isInstalled, promptInstall } = useInstallPrompt();

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-ink-900">
          Help &amp; Technical Support
        </h1>
        <p className="text-sm text-ink-600 mt-1">
          Simple step-by-step instructions for using ChurchDesk and requesting assistance.
        </p>
      </div>

      <Tabs
        tabs={HELP_TABS}
        activeTab={activeTab}
        onChange={setActiveTab}
        ariaLabel="Help and support sections"
      />

      {activeTab === 'getting_started' && (
        <div className="space-y-4">
          <Card className="bg-forest-50/70 border-forest-200">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex items-start gap-3">
                <Smartphone className="h-6 w-6 text-forest-700 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <h2 className="font-semibold text-base text-ink-900">
                    Install ChurchDesk on Android
                  </h2>
                  <p className="text-sm text-ink-700 mt-0.5">
                    {isInstalled
                      ? 'ChurchDesk is already installed on this device.'
                      : 'Add ChurchDesk to your Android home screen for quick one-tap access.'}
                  </p>
                </div>
              </div>
              {canInstall ? (
                <Button onClick={() => void promptInstall()} className="shrink-0">
                  Install ChurchDesk
                </Button>
              ) : null}
            </div>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {GETTING_STARTED_GUIDES.map((guide) => (
              <Card key={guide.id}>
                <h3 className="font-semibold text-base text-forest-900 mb-2.5">{guide.title}</h3>
                <ol className="list-decimal list-inside space-y-1.5 text-sm text-ink-700 leading-relaxed">
                  {guide.steps.map((step, idx) => (
                    <li key={idx}>{step}</li>
                  ))}
                </ol>
              </Card>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'setup' && (
        <Card>
          <CardHeader
            title="Technical Setup Guide"
            subtitle="What your church needs to run ChurchDesk smoothly."
          />
          <ul className="space-y-2.5 text-sm text-ink-800">
            {TECHNICAL_REQUIREMENTS.map((item, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2.5 rounded-xl border border-cream-300 bg-cream-50 p-3"
              >
                <HelpCircle className="h-4 w-4 text-forest-700 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
          <p className="text-sm text-ink-600 mt-4 leading-relaxed">
            Churches do not need to purchase a local server or configure complicated software. Authorized church staff simply open ChurchDesk in their browser on a smartphone, tablet, or computer.
          </p>
        </Card>
      )}

      {activeTab === 'troubleshooting' && (
        <Card>
          <CardHeader
            title="Troubleshooting Guide"
            subtitle="Tap an issue below for simple step-by-step checks."
          />
          <div className="space-y-2.5">
            {TROUBLESHOOTING_ITEMS.map((item) => {
              const isOpen = openFaqId === item.id;
              return (
                <div
                  key={item.id}
                  className="rounded-xl border border-cream-300 bg-cream-50 overflow-hidden"
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqId(isOpen ? null : item.id)}
                    className="w-full min-h-[48px] px-4 py-3 flex items-center justify-between gap-3 text-left font-semibold text-sm sm:text-base text-ink-900 hover:bg-cream-200/70 cursor-pointer"
                  >
                    <span>{item.title}</span>
                    {isOpen ? (
                      <ChevronUp className="h-4 w-4 shrink-0 text-ink-600" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="h-4 w-4 shrink-0 text-ink-600" aria-hidden="true" />
                    )}
                  </button>
                  {isOpen ? (
                    <div className="px-4 pb-4 pt-1 border-t border-cream-200 bg-white">
                      <ol className="list-decimal list-inside space-y-1.5 text-sm text-ink-700 leading-relaxed">
                        {item.steps.map((step, idx) => (
                          <li key={idx}>{step}</li>
                        ))}
                      </ol>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {activeTab === 'request' && <SupportRequestSection />}
    </div>
  );
}
