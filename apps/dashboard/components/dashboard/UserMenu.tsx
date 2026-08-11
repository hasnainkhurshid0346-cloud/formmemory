'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { LogOut, User as UserIcon } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

interface UserMenuProps {
  email: string;
}

export function UserMenu({ email }: UserMenuProps) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  }

  return (
    <div className="relative">
      <button
        onClick={() => setIsOpen((v) => !v)}
        className="flex items-center gap-2 px-3 py-1.5 rounded-lg hover:bg-neutral-50 transition-colors"
      >
        <div className="w-7 h-7 rounded-full bg-brand-100 flex items-center justify-center">
          <UserIcon size={13} className="text-brand-700" />
        </div>
        <span className="text-sm font-medium text-neutral-700 max-w-[180px] truncate">
          {email}
        </span>
      </button>

      {isOpen && (
        <>
          <div
            className="fixed inset-0 z-10"
            onClick={() => setIsOpen(false)}
          />
          <div className="absolute right-0 mt-2 w-56 bg-white border border-neutral-150 rounded-lg shadow-lg z-20 overflow-hidden">
            <div className="px-3 py-2 border-b border-neutral-100">
              <div className="text-xs text-neutral-400">Signed in as</div>
              <div className="text-sm font-medium text-neutral-800 truncate">
                {email}
              </div>
            </div>
            <button
              onClick={handleSignOut}
              className="w-full flex items-center gap-2 px-3 py-2 text-sm text-neutral-700 hover:bg-neutral-50 transition-colors"
            >
              <LogOut size={14} strokeWidth={1.8} />
              Sign out
            </button>
          </div>
        </>
      )}
    </div>
  );
}