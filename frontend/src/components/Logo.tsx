import React from 'react';

interface LogoProps {
  light?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export default function Logo({ light = false, size = 'md' }: LogoProps) {
  const textColor = light ? '#F5EDE3' : '#3D0C0C';
  const subColor = light ? '#E8C08E' : '#A01C1C';
  const sizes = { sm: 100, md: 140, lg: 180 };
  const w = sizes[size];
  const scale = w / 140;

  return (
    <svg width={w} height={w * 0.36} viewBox="0 0 140 50" fill="none" xmlns="http://www.w3.org/2000/svg">
      {/* Flamingo bird silhouette */}
      <g transform="translate(110, 4)">
        <ellipse cx="12" cy="10" rx="7" ry="9" fill={light ? '#E8C08E' : '#C83030'} opacity="0.9" />
        <circle cx="12" cy="4" r="4" fill={light ? '#F5EDE3' : '#7B1414'} />
        <path d="M12 8 Q8 14 4 18 Q2 22 6 22 Q10 20 12 16" fill={light ? '#E8C08E' : '#C83030'} />
        <path d="M12 16 Q10 24 8 28 Q7 30 9 30 Q11 30 12 28 Q13 26 12 22" fill={light ? '#E8C08E' : '#A01C1C'} />
        <path d="M9 28 Q6 32 4 34" stroke={light ? '#E8C08E' : '#C83030'} strokeWidth="1.5" strokeLinecap="round" />
        <path d="M12 28 Q12 32 11 34" stroke={light ? '#E8C08E' : '#C83030'} strokeWidth="1.5" strokeLinecap="round" />
      </g>
      {/* FLAMINGO text */}
      <text x="0" y="28" fontFamily="Playfair Display, serif" fontSize="22" fontWeight="700" fill={textColor} letterSpacing="1">FLAMINGO</text>
      {/* — clothes — */}
      <line x1="0" y1="34" x2="16" y2="34" stroke={subColor} strokeWidth="0.8" />
      <text x="18" y="38" fontFamily="Lato, sans-serif" fontSize="8" fontWeight="400" fill={subColor} letterSpacing="2">clothes</text>
      <line x1="66" y1="34" x2="82" y2="34" stroke={subColor} strokeWidth="0.8" />
    </svg>
  );
}
