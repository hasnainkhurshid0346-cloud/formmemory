/**
 * FylloLogo
 *
 * Reusable brand logo component.
 * Uses the actual Fyllo logo PNG from public/logo.png.
 */

import React from 'react';

interface FylloLogoProps {
  size?: number;
}

export function FylloLogo({ size = 32 }: FylloLogoProps): React.ReactElement {
  return (
    <img
      src={chrome.runtime.getURL('logo.png')}
      alt="Fyllo"
      width={size}
      height={size}
      style={{
        width: size,
        height: size,
        objectFit: 'contain',
        display: 'block',
      }}
    />
  );
}