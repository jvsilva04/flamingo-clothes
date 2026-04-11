import React from 'react';

interface LogoProps {
  size?: 'sm' | 'md' | 'lg';
  light?: boolean;
}

export default function Logo({ size = 'md' }: LogoProps) {
  const widths = { sm: 120, md: 160, lg: 200 };
  return (
    <img
      src="/logo.png"
      alt="Flamingo Clothes"
      width={widths[size]}
      style={{ objectFit: 'contain', margin: 'auto' }}
    />
  );
}