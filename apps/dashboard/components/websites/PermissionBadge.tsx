import { Check, HelpCircle, Ban } from 'lucide-react';

type Permission = 'allow' | 'ask' | 'block';

interface Props {
  permission: Permission;
  size?: 'sm' | 'md';
}

export function PermissionBadge({ permission, size = 'md' }: Props) {
  const config = {
    allow: {
      label: 'Allow',
      icon: Check,
      className: 'bg-success-50 text-success-700 border-success-200',
    },
    ask: {
      label: 'Ask',
      icon: HelpCircle,
      className: 'bg-neutral-100 text-neutral-700 border-neutral-200',
    },
    block: {
      label: 'Block',
      icon: Ban,
      className: 'bg-error-50 text-error-700 border-error-200',
    },
  }[permission];

  const Icon = config.icon;
  const sizes = size === 'sm'
    ? 'text-[10px] px-1.5 py-0.5 gap-1'
    : 'text-xs px-2 py-0.5 gap-1.5';

  return (
    <span
      className={`inline-flex items-center font-semibold border rounded-full ${sizes} ${config.className}`}
    >
      <Icon size={size === 'sm' ? 9 : 10} strokeWidth={2.5} />
      {config.label}
    </span>
  );
}