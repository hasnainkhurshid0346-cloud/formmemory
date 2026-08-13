/**
 * FylloLogo — Reusable brand logo
 * Uses the logo.png from /public.
 */

import Image from 'next/image';

interface FylloLogoProps {
  size?: number;
  className?: string;
}

export function FylloLogo({ size = 32, className = '' }: FylloLogoProps) {
  return (
    <Image
      src="/logo.png"
      alt="Fyllo"
      width={size}
      height={size}
      priority
      className={className}
      style={{
        width: size,
        height: size,
        objectFit: 'contain',
      }}
    />
  );
}