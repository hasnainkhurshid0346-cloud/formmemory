'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  User,
  FileText,
  Globe,
  Shield,
  Lock,
  Laptop,
  Settings,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { FylloLogo } from '@/components/ui/FylloLogo';

const NAV_ITEMS = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/profiles', label: 'Profiles', icon: User },
  { href: '/forms', label: 'Forms', icon: FileText },
  { href: '/websites', label: 'Websites', icon: Globe },
  { href: '/privacy', label: 'Privacy', icon: Shield },
  { href: '/security', label: 'Security', icon: Lock },
  { href: '/devices', label: 'Devices', icon: Laptop },
  { href: '/settings', label: 'Settings', icon: Settings },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="w-64 h-screen bg-white border-r border-neutral-150 flex flex-col">
      {/* Logo */}
      <div className="px-6 py-5 border-b border-neutral-100">
        <Link href="/dashboard" className="flex items-center gap-2.5">
          <FylloLogo size={32} />
          <span className="text-base font-bold text-neutral-900 tracking-tight">
            Fyllo
          </span>
        </Link>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 overflow-y-auto">
        <ul className="space-y-0.5">
          {NAV_ITEMS.map((item) => {
            const isActive = pathname === item.href;
            const Icon = item.icon;

            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className={cn(
                    'flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-brand-50 text-brand-700'
                      : 'text-neutral-600 hover:bg-neutral-50 hover:text-neutral-900'
                  )}
                >
                  <Icon size={15} strokeWidth={1.8} />
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Footer branding */}
      <div className="px-6 py-4 border-t border-neutral-100">
        <p className="text-[11px] text-neutral-400 leading-relaxed">
          Fill once. Remember always.
        </p>
      </div>
    </aside>
  );
}