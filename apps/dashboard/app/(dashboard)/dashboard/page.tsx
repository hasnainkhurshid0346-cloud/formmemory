import { createClient } from '@/lib/supabase/server';

export const metadata = {
  title: 'Dashboard — FormMemory',
};

export default async function DashboardPage() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-neutral-900 tracking-tight">
          Welcome back
        </h1>
        <p className="text-sm text-neutral-500 mt-1">
          Signed in as {user?.email}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <StatCard
          label="Profiles"
          value="1"
          description="Personal profile"
        />
        <StatCard
          label="Stored fields"
          value="—"
          description="Coming in Stage 24"
        />
        <StatCard
          label="Sync status"
          value="Disabled"
          description="Enable in extension"
        />
      </div>

      <div className="mt-8 bg-brand-50 border border-brand-100 rounded-xl p-5">
  <h2 className="text-sm font-semibold text-brand-800 mb-1">
    Welcome to Fyllo
  </h2>
  <p className="text-sm text-brand-700 leading-relaxed">
    Your account is ready. Add profile information to start filling forms
    intelligently across the web.
  </p>
</div>
    </div>
  );
}

function StatCard({
  label,
  value,
  description,
}: {
  label: string;
  value: string;
  description: string;
}) {
  return (
    <div className="bg-white border border-neutral-150 rounded-xl p-5">
      <div className="text-xs font-semibold text-neutral-400 uppercase tracking-wide">
        {label}
      </div>
      <div className="text-2xl font-bold text-neutral-900 tracking-tight mt-2">
        {value}
      </div>
      <div className="text-xs text-neutral-500 mt-1">{description}</div>
    </div>
  );
}