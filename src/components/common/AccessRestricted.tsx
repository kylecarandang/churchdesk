import { ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Card } from './Card';

export function AccessRestricted({
  sectionName,
  description = 'Your current church role does not include permission to view this section. Please contact your Pastor or Church Administrator if you need access.',
}: {
  sectionName: string;
  description?: string;
}) {
  return (
    <Card className="max-w-xl mx-auto my-6 text-center py-8">
      <div className="h-12 w-12 rounded-2xl bg-gold-50 text-gold-700 border border-gold-200 flex items-center justify-center mx-auto mb-4">
        <ShieldAlert className="h-6 w-6" aria-hidden="true" />
      </div>
      <h1 className="text-xl font-semibold text-ink-900">{sectionName} Access Restricted</h1>
      <p className="text-sm text-ink-600 mt-2 leading-relaxed">{description}</p>
      <div className="mt-6">
        <Link
          to="/"
          className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 rounded-xl bg-forest-700 text-white font-medium hover:bg-forest-800 transition-colors"
        >
          Return to Dashboard
        </Link>
      </div>
    </Card>
  );
}
