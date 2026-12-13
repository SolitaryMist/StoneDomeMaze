import React from 'react';

export function LabyrinthCrestSvg({ className = 'w-14 h-14' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      {/* Outer carved stone arch silhouette */}
      <path
        d="M10 56V26C10 13.85 19.85 4 32 4C44.15 4 54 13.85 54 26V56H10Z"
        fill="#1e1711"
        stroke="#d8a556"
        strokeWidth="2.5"
      />
      {/* Concentric stone maze passages */}
      <path
        d="M18 52V27C18 19.27 24.27 13 32 13C39.73 13 46 19.27 46 27V44H25V28C25 24.13 28.13 21 32 21C35.87 21 39 24.13 39 28V36H31"
        stroke="#c99546"
        strokeWidth="2.4"
        strokeLinecap="square"
      />
      {/* Keystone sun diamond at arch apex */}
      <path d="M32 6L35 10L32 14L29 10L32 6Z" fill="#f5ca7a" />
      {/* Base threshold bar */}
      <rect x="6" y="54" width="52" height="5" rx="1" fill="#8f6732" stroke="#f0c27b" strokeWidth="1.2" />
    </svg>
  );
}

export function SunKeyIcon({ active, className = 'w-7 h-7' }: { active: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
      <circle
        cx="14"
        cy="14"
        r="12.5"
        fill={active ? '#2f2110' : '#17130f'}
        stroke={active ? '#f2be63' : '#584b3c'}
        strokeWidth="1.5"
      />
      <circle
        cx="14"
        cy="10"
        r="4.2"
        fill={active ? '#f0b650' : 'none'}
        stroke={active ? '#fff0c4' : '#655747'}
        strokeWidth="1.6"
      />
      <path
        d="M14 14.5V22.5M14 19H18M14 21.5H17"
        stroke={active ? '#f5c76e' : '#655747'}
        strokeWidth="2"
        strokeLinecap="round"
      />
      {active && <circle cx="14" cy="10" r="1.5" fill="#fff6d6" />}
    </svg>
  );
}

export function MoonKeyIcon({ active, className = 'w-7 h-7' }: { active: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
      <circle
        cx="14"
        cy="14"
        r="12.5"
        fill={active ? '#16212e' : '#17130f'}
        stroke={active ? '#9ecbff' : '#584b3c'}
        strokeWidth="1.5"
      />
      <path
        d="M16.8 6.8C13.6 7.1 11.4 9.7 11.7 12.7C11.9 14.6 13.1 16 14.8 16.5C12.1 16.8 9.6 14.8 9.3 12C9 9.1 11.2 6.5 14.2 6.2C15.1 6.1 16 6.3 16.8 6.8Z"
        fill={active ? '#d8ecff' : 'none'}
        stroke={active ? '#eef6ff' : '#655747'}
        strokeWidth="1.4"
      />
      <path
        d="M14 15.5V22.5M14 19.5H17.5M14 22H16.5"
        stroke={active ? '#b8d9ff' : '#655747'}
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function StarCrystalIcon({ active, className = 'w-7 h-7' }: { active: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
      <circle
        cx="14"
        cy="14"
        r="12.5"
        fill={active ? '#102830' : '#17130f'}
        stroke={active ? '#66e4ff' : '#584b3c'}
        strokeWidth="1.5"
      />
      <path
        d="M14 5.5L19.5 14L14 22.5L8.5 14L14 5.5Z"
        fill={active ? '#46d8f5' : 'none'}
        stroke={active ? '#d8fbff' : '#655747'}
        strokeWidth="1.6"
      />
      {active && (
        <path d="M14 8.5L16.5 14L14 19.5L11.5 14L14 8.5Z" fill="#cff8ff" />
      )}
    </svg>
  );
}
