import Link from 'next/link';
import { User,ChevronRight } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { CreateProfileDialog } from '@/components/profiles/CreateProfileDialog';

export const metadata = {
  title: 'Profiles — FormMemory',
};

export default async function ProfilesPage() {
  const supabase = createClient();

  const { data: profiles, error } = await supabase
    .from('profiles')
    .select(`
      id,
      name,
      description,
      is_default,
      created_at,
      profile_fields(count)
    `)
    .is('deleted_at', null)
    .order('is_default', { ascending: false })
    .order('created_at', { ascending: true });

  if (error) {
    return (
      <div className="text-error-700 text-sm">Error loading profiles: {error.message}</div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900 tracking-tight">
            Profiles
          </h1>
          <p className="text-sm text-neutral-500 mt-1">
            Manage the containers for your saved information.
          </p>
        </div>
        <CreateProfileDialog />
      </div>

      {profiles && profiles.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {profiles.map((profile) => {
            const fieldCount =
              Array.isArray(profile.profile_fields) && profile.profile_fields[0]
                ? (profile.profile_fields[0] as { count: number }).count
                : 0;

            return (
              <Link
                key={profile.id}
                href={`/profiles/${profile.id}`}
                className="group bg-white border border-neutral-150 rounded-xl p-5 hover:border-brand-200 hover:shadow-sm transition-all"
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="w-10 h-10 rounded-lg bg-brand-50 border border-brand-100 flex items-center justify-center">
                    <User size={18} className="text-brand-600" strokeWidth={1.8} />
                  </div>
                  <ChevronRight
                    size={16}
                    className="text-neutral-300 group-hover:text-brand-400 group-hover:translate-x-0.5 transition-all"
                  />
                </div>

                <div className="flex items-baseline gap-2 mb-1">
                  <h3 className="text-base font-semibold text-neutral-900 tracking-tight">
                    {profile.name}
                  </h3>
                  {profile.is_default && (
                    <span className="text-[10px] font-semibold text-brand-700 bg-brand-50 border border-brand-100 rounded px-1.5 py-0.5 uppercase tracking-wider">
                      Default
                    </span>
                  )}
                </div>

                {profile.description && (
                  <p className="text-xs text-neutral-500 mb-3 line-clamp-2">
                    {profile.description}
                  </p>
                )}

                <div className="text-xs text-neutral-400 mt-2">
                  {fieldCount} {fieldCount === 1 ? 'field' : 'fields'} stored
                </div>
              </Link>
            );
          })}
        </div>
      ) : (
        <EmptyState />
      )}
    </div>
  );
}

function EmptyState() {
  return (
    <div className="bg-neutral-50 border border-dashed border-neutral-200 rounded-xl p-12 text-center">
      <div className="w-14 h-14 mx-auto rounded-xl bg-white border border-neutral-150 flex items-center justify-center mb-4">
        <User size={22} className="text-neutral-300" strokeWidth={1.5} />
      </div>
      <h3 className="text-base font-semibold text-neutral-900 mb-1">
        No profiles yet
      </h3>
      <p className="text-sm text-neutral-500 max-w-sm mx-auto">
        Create your first profile to start saving information for autofill.
      </p>
    </div>
  );
}