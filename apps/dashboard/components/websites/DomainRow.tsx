'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Globe, Trash2, Loader2 } from 'lucide-react';
import { PermissionBadge } from './PermissionBadge';
import {
  updateDomainPermission,
  deleteDomainPermission,
} from '@/app/(dashboard)/websites/actions';

type Permission = 'allow' | 'ask' | 'block';

interface Props {
  domain: {
    id: string;
    domain: string;
    permission: Permission;
    updated_at: string;
  };
}

export function DomainRow({ domain }: Props) {
  const router = useRouter();
  const [permission, setPermission] = useState<Permission>(domain.permission);
  const [isUpdating, setIsUpdating] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  async function handleChange(newPermission: Permission) {
    if (newPermission === permission) return;

    setPermission(newPermission);
    setIsUpdating(true);

    const result = await updateDomainPermission(domain.id, newPermission);
    setIsUpdating(false);

    if (result.error) {
      setPermission(domain.permission); // revert
      alert(result.error);
      return;
    }

    router.refresh();
  }

  async function handleDelete() {
    if (!confirm(`Delete rule for ${domain.domain}?`)) return;

    setIsDeleting(true);
    const result = await deleteDomainPermission(domain.id);

    if (result.error) {
      alert(result.error);
      setIsDeleting(false);
      return;
    }

    router.refresh();
  }

  return (
    <div className="flex items-center justify-between px-4 py-3 group hover:bg-neutral-50">
      <div className="flex items-center gap-3 flex-1 min-w-0">
        <div className="w-8 h-8 rounded-lg bg-neutral-50 border border-neutral-150 flex items-center justify-center flex-shrink-0">
          <Globe size={14} className="text-neutral-400" strokeWidth={1.8} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-sm font-medium text-neutral-900 font-mono truncate">
            {domain.domain}
          </div>
          <div className="text-[11px] text-neutral-400 mt-0.5">
            Updated {formatRelativeTime(domain.updated_at)}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <div className="flex bg-neutral-100 rounded-md p-0.5 gap-0.5">
          {(['allow', 'ask', 'block'] as Permission[]).map((p) => (
            <button
              key={p}
              onClick={() => handleChange(p)}
              disabled={isUpdating}
              className={`text-[11px] font-semibold px-2 py-1 rounded transition-colors ${
                permission === p
                  ? p === 'allow'
                    ? 'bg-white text-success-700 shadow-sm'
                    : p === 'ask'
                      ? 'bg-white text-brand-700 shadow-sm'
                      : 'bg-white text-error-700 shadow-sm'
                  : 'text-neutral-500 hover:text-neutral-800'
              }`}
            >
              {p.charAt(0).toUpperCase() + p.slice(1)}
            </button>
          ))}
        </div>

        <button
          onClick={handleDelete}
          disabled={isDeleting}
          className="p-1.5 text-neutral-400 hover:text-error-700 hover:bg-error-50 rounded transition-colors opacity-0 group-hover:opacity-100"
          title="Delete rule"
        >
          {isDeleting ? (
            <Loader2 size={13} className="animate-spin" />
          ) : (
            <Trash2 size={13} />
          )}
        </button>
      </div>
    </div>
  );
}

function formatRelativeTime(iso: string): string {
  const then = new Date(iso).getTime();
  const now = Date.now();
  const seconds = Math.floor((now - then) / 1000);

  if (seconds < 60) return 'just now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  if (seconds < 2592000) return `${Math.floor(seconds / 86400)}d ago`;

  return new Date(iso).toLocaleDateString();
}