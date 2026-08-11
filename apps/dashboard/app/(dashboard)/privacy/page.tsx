import { Shield, Download,  } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { PrivacyClient } from './privacy-client';

export const metadata = {
  title: 'Privacy Center — FormMemory',
};

export default async function PrivacyPage() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const [
    profilesCount,
    fieldsCount,
    aliasesCount,
    correctionsCount,
    sessionsCount,
    permissionsCount,
    devicesCount,
  ] = await Promise.all([
    supabase.from('profiles').select('id', { count: 'exact', head: true }).is('deleted_at', null),
    supabase.from('profile_fields').select('id', { count: 'exact', head: true }).is('deleted_at', null),
    supabase.from('field_aliases').select('id', { count: 'exact', head: true }),
    supabase.from('field_corrections').select('id', { count: 'exact', head: true }),
    supabase.from('form_sessions').select('id', { count: 'exact', head: true }),
    supabase.from('domain_permissions').select('id', { count: 'exact', head: true }),
    supabase.from('devices').select('id', { count: 'exact', head: true }),
  ]);

  const counts = {
    profiles: profilesCount.count ?? 0,
    fields: fieldsCount.count ?? 0,
    aliases: aliasesCount.count ?? 0,
    corrections: correctionsCount.count ?? 0,
    sessions: sessionsCount.count ?? 0,
    permissions: permissionsCount.count ?? 0,
    devices: devicesCount.count ?? 0,
  };

  const accountAge = user?.created_at ? formatAge(user.created_at) : '—';

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-neutral-900 tracking-tight">
          Privacy Center
        </h1>
        <p className="text-sm text-neutral-500 mt-1">
          Control, export, and delete your data at any time.
        </p>
      </div>

      {/* Privacy promise banner */}
      <div className="mb-8 bg-brand-50 border border-brand-100 rounded-xl p-4 flex items-start gap-3">
        <Shield size={16} className="text-brand-600 mt-0.5 flex-shrink-0" />
        <div className="text-sm text-brand-700 leading-relaxed">
          <strong className="font-semibold">Your data belongs to you.</strong>{' '}
          Passwords, payment fields, and OTPs are never captured. All cloud data is
          protected by row-level security — no one else can see it.
        </div>
      </div>

      {/* Data summary */}
      <section className="mb-10">
        <h2 className="text-sm font-semibold text-neutral-800 uppercase tracking-wider mb-4">
          Your Data
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <SummaryCard label="Profiles" value={counts.profiles} />
          <SummaryCard label="Field values" value={counts.fields} />
          <SummaryCard label="Learned aliases" value={counts.aliases} />
          <SummaryCard label="Corrections" value={counts.corrections} />
          <SummaryCard label="Form sessions" value={counts.sessions} />
          <SummaryCard label="Website rules" value={counts.permissions} />
          <SummaryCard label="Devices" value={counts.devices} />
          <SummaryCard label="Account age" value={accountAge} />
        </div>
      </section>

      {/* Export */}
      <section className="mb-10">
        <h2 className="text-sm font-semibold text-neutral-800 uppercase tracking-wider mb-4">
          Export
        </h2>
        <div className="bg-white border border-neutral-150 rounded-xl p-5">
          <div className="flex items-start gap-4">
            <div className="w-10 h-10 rounded-lg bg-brand-50 border border-brand-100 flex items-center justify-center flex-shrink-0">
              <Download size={18} className="text-brand-600" strokeWidth={1.8} />
            </div>
            <div className="flex-1">
              <h3 className="text-sm font-semibold text-neutral-900 mb-1">
                Export all your data
              </h3>
              <p className="text-xs text-neutral-500 mb-4 leading-relaxed">
                Download everything stored in your account as a JSON file. Contains
                your profiles, fields, learned data, form sessions, and settings.
              </p>
              <a
                href="/privacy/export"
                className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-neutral-200 text-neutral-800 text-sm font-semibold rounded-lg hover:bg-neutral-50 transition-colors"
              >
                <Download size={13} strokeWidth={2} />
                Export as JSON
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Client-side interactive sections */}
      <PrivacyClient counts={counts} userEmail={user?.email ?? ''} />
    </div>
  );
}

function SummaryCard({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="bg-white border border-neutral-150 rounded-xl p-4">
      <div className="text-2xl font-bold text-neutral-900 tracking-tight">
        {value}
      </div>
      <div className="text-xs text-neutral-500 font-medium mt-1">{label}</div>
    </div>
  );
}

function formatAge(iso: string): string {
  const created = new Date(iso).getTime();
  const now = Date.now();
  const days = Math.floor((now - created) / (1000 * 60 * 60 * 24));

  if (days === 0) return 'Today';
  if (days === 1) return '1 day';
  if (days < 30) return `${days} days`;
  if (days < 365) return `${Math.floor(days / 30)} months`;
  return `${Math.floor(days / 365)} years`;
}