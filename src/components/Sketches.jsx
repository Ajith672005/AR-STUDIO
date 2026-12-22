export function ArrowDoodle({ className = '', flip = false }) {
  return (
    <svg
      viewBox="0 0 120 44"
      fill="none"
      aria-hidden="true"
      className={className}
      style={flip ? { transform: 'scaleX(-1)' } : undefined}
    >
      <path
        d="M4 30c17 4 30-2 43-11 8-5 17-9 27-8 10 1 18 7 26 14"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeDasharray="0.1 5"
      />
      <path
        d="M91 14c4 6 7 9 10 11-4 1-8 3-11 7"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Spark({ className = '' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <path
        d="M12 2.5c.7 5.5 2.8 8.1 8.3 9.5-5.5 1.4-7.6 4-8.3 9.5-.7-5.5-2.8-8.1-8.3-9.5C9.2 10.6 11.3 8 12 2.5Z"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path d="M5 3.5c.2 1.6.8 2.3 2.3 2.7C5.8 6.6 5.2 7.3 5 9" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />
    </svg>
  );
}

export function UnderlineDoodle({ className = '' }) {
  return (
    <svg viewBox="0 0 180 14" fill="none" aria-hidden="true" className={className} preserveAspectRatio="none">
      <path
        d="M3 8.5c24-4 44 1 67-1.5 22-2.4 44-3.6 74 .5 9 1.3 19 1 33-1"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path d="M28 12c31-2 62-2.6 96-1.4" stroke="currentColor" strokeWidth="0.9" strokeLinecap="round" opacity="0.7" />
    </svg>
  );
}

export function Tape({ className = '' }) {
  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none absolute block h-7 w-24 -rotate-3 border border-[#e2d793] bg-[#f5efad]/80 ${className}`}
      style={{ clipPath: 'polygon(2% 8%, 98% 0, 100% 92%, 4% 100%)' }}
    />
  );
}

export function PencilDoodle({ className = '' }) {
  return (
    <svg viewBox="0 0 96 96" fill="none" aria-hidden="true" className={className}>
      <path d="M22 74 77 19l7 7-55 55-11 4 4-11Z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="m67 29 7 7M22 74l7 7" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
      <path d="m18 85 5-14 9 9-14 5Z" fill="currentColor" opacity="0.14" />
      <path d="M82 8v12M76 14h12M10 22c4 0 6 2 6 6M74 84c0-4 2-6 6-6" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />
    </svg>
  );
}

export function FrameDoodle({ className = '' }) {
  return (
    <svg viewBox="0 0 96 80" fill="none" aria-hidden="true" className={className}>
      <rect x="10" y="9" width="66" height="56" rx="2" stroke="currentColor" strokeWidth="1.3" />
      <path d="M10 54l17-17 12 12 9-8 28 24" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
      <circle cx="56" cy="25" r="5" stroke="currentColor" strokeWidth="1.2" />
      <path d="M81 24c5 1 8 3 10 6M84 38c3 2 5 5 6 9" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />
    </svg>
  );
}

export function PlayDoodle({ className = '' }) {
  return (
    <svg viewBox="0 0 96 80" fill="none" aria-hidden="true" className={className}>
      <rect x="9" y="12" width="70" height="50" rx="3" stroke="currentColor" strokeWidth="1.3" />
      <path d="m40 28 18 10-18 10V28Z" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
      <path d="M9 70c11-3 22-2 34 1M52 70c10-2 19-2 27 0" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />
      <path d="M80 5v11M75 10h10" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />
    </svg>
  );
}

export function QrDoodle({ className = '' }) {
  return (
    <svg viewBox="0 0 84 84" fill="none" aria-hidden="true" className={className}>
      <rect x="8" y="8" width="24" height="24" rx="2" stroke="currentColor" strokeWidth="1.3" />
      <rect x="52" y="8" width="24" height="24" rx="2" stroke="currentColor" strokeWidth="1.3" />
      <rect x="8" y="52" width="24" height="24" rx="2" stroke="currentColor" strokeWidth="1.3" />
      <path d="M16 16h8v8h-8zM60 16h8v8h-8zM16 60h8v8h-8z" fill="currentColor" opacity="0.75" />
      <path d="M44 44h8v8h-8zM60 44h8v8h-8zM52 52h8v8h-8zM68 60h8v8h-8zM44 68h8v8h-8zM60 68h8v8h-8z" fill="currentColor" opacity="0.55" />
    </svg>
  );
}

export function PhoneScanDoodle({ className = '' }) {
  return (
    <svg viewBox="0 0 150 210" fill="none" aria-hidden="true" className={className}>
      <rect x="36" y="8" width="78" height="184" rx="12" stroke="currentColor" strokeWidth="1.3" transform="rotate(-3 75 100)" />
      <rect x="45" y="26" width="60" height="142" rx="3" stroke="currentColor" strokeWidth="1" opacity="0.45" transform="rotate(-3 75 100)" />
      <circle cx="75" cy="184" r="3.5" stroke="currentColor" strokeWidth="1" />
      <path
        d="M54 58c8-7 19-9 27-4 9 6 7 17-4 20-9 2-15-2-15-8 0-4 4-7 8-6"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
        fill="none"
      />
      <path d="m78 64 12 6-12 6V64Z" fill="currentColor" opacity="0.55" />
      <path d="M118 40c6 4 10 9 13 16M124 74c4 3 7 7 9 12" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeDasharray="2 5" />
      <path d="M20 22c5-2 9-2 14 0M9 42c4 1 7 3 10 6" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />
      <path d="M25 148c7 1 13 4 19 9M18 172c4 0 8 1 11 3" stroke="currentColor" strokeWidth="1" strokeLinecap="round" opacity="0.6" />
    </svg>
  );
}

export function Squiggle({ className = '' }) {
  return (
    <svg viewBox="0 0 70 20" fill="none" aria-hidden="true" className={className}>
      <path
        d="M2 12c6-9 10 6 16-2s10 8 17 0 11 6 17-1 8 4 16 2"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function MarginNote({ children, className = '', rotate = -2 }) {
  return (
    <p
      className={`hand text-[#8d7c69] ${className}`}
      style={{ transform: `rotate(${rotate}deg)` }}
    >
      {children}
    </p>
  );
}
