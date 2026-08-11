import { Globe, } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { AddDomainDialog } from '@/components/websites/AddDomainDialog';
import { DomainRow } from '@/components/websites/DomainRow';

export const metadata = {
  title: 'Websites — FormMemory',
};

interface DomainPermissionRow {
  id: string;
  domain: string;
  permission: 'allow' | 'ask' | 'block';
  created_at: string;
  updated_at: string;
}

export default async function WebsitesPage() {
  const supabase = createClient();

  const { data, error } = await supabase
    .from('domain_permissions')
    .select('id, domain, permission, created_at, updated_at')
    .order('permission', { ascending: false })
    .order('domain', { ascending: true });

  if (error) {
    return (
      <div className="text-error-700 text-sm">
        Error loading domain permissions: {error.message}
      </div>
    );
  }

  const domains: DomainPermissionRow[] = (data ?? []) as DomainPermissionRow[];

  const stats = {
    allow: domains.filter((d) => d.permission === 'allow').length,
    ask: domains.filter((d) => d.permission === 'ask').length,
    block: domains.filter((d) => d.permission === 'block').length,
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900 tracking-tight">
            Websites
          </h1>
          <p className="text-sm text-neutral-500 mt-1">
            Control which sites FormMemory can interact with.
          </p>
        </div>
        <AddDomainDialog />
      </div>

      {/* Stats bar */}
      <div className="grid grid-cols-3 gap-3 mb-6">
        <StatBox label="Allowed" count={stats.allow} color="success" />
        <StatBox label="Ask each time" count={stats.ask} color="neutral" />
        <StatBox label="Blocked" count={stats.block} color="error" />
      </div>

      {/* Domain list */}
      {domains.length > 0 ? (
        <div className="bg-white border border-neutral-150 rounded-xl overflow-hidden">
          {domains.map((domain, idx) => (
            <div
              key={domain.id}
              className={idx > 0 ? 'border-t border-neutral-100' : ''}
            >
              <DomainRow domain={domain} />
            </div>
          ))}
        </div>
      ) : (
        <EmptyState />
      )}

      {/* Info footer */}
      <div className="mt-6 bg-brand-50 border border-brand-100 rounded-xl p-4">
        <p className="text-xs text-brand-700 leading-relaxed">
          <strong>Default behavior:</strong> Websites without an explicit rule use{' '}
          <em>ask</em>. FormMemory always blocks payment pages, banking sites, and
          fields marked as sensitive — even on domains you allow.
        </p>
      </div>
    </div>
  );
}

function StatBox({
  label,
  count,
  color,
}: {
  label: string;
  count: number;
  color: 'success' | 'neutral' | 'error';
}) {
  const colorStyles = {
    success: 'bg-success-50 border-success-200 text-success-700',
    neutral: 'bg-neutral-50 border-neutral-200 text-neutral-600',
    error: 'bg-error-50 border-error-200 text-error-700',
  }[color];

  return (
    <div className={`border rounded-xl p-4 ${colorStyles}`}>
      <div className="text-2xl font-bold tracking-tight">{count}</div>
      <div className="text-xs font-medium mt-0.5">{label}</div>
    </div>
  );
}

function EmptyState() {
  return (
    <div className="bg-neutral-50 border border-dashed border-neutral-200 rounded-xl p-12 text-center">
      <div className="w-14 h-14 mx-auto rounded-xl bg-white border border-neutral-150 flex items-center justify-center mb-4">
        <Globe size={22} className="text-neutral-300" strokeWidth={1.5} />
      </div>
      <h3 className="text-base font-semibold text-neutral-900 mb-1">
        No custom rules yet
      </h3>
      <p className="text-sm text-neutral-500 max-w-sm mx-auto">
        Add a domain to explicitly allow, ask, or block FormMemory on that site.
      </p>
    </div>
  );
}