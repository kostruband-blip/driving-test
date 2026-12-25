/** The pictures of the three ways to study. Decoration: the title beside them says the same. */
const svg = { "aria-hidden": true, focusable: false } as const;

export function CardsPicture() {
  return (
    <svg viewBox="0 0 120 88" {...svg}>
      <g transform="rotate(-15 30 48)">
        <rect x="10" y="18" width="46" height="60" rx="8" fill="#1f7bf2" />
      </g>
      <g transform="rotate(-8 44 46)">
        <rect x="22" y="12" width="52" height="64" rx="8" fill="#fff" stroke="#8fbcf7" strokeWidth="1.5" />
        <path d="M22 24V20a8 8 0 0 1 8-8h36a8 8 0 0 1 8 8v4z" fill="#1f7bf2" />
      </g>
      <g transform="rotate(4 78 48)">
        <rect x="42" y="14" width="70" height="68" rx="10" fill="#fff" stroke="#c3d5ee" strokeWidth="1.5" />
        <path d="M77 24 103 70H51z" fill="#fff" stroke="#e02b20" strokeWidth="6" strokeLinejoin="round" />
        <circle cx="78" cy="41" r="3.2" fill="#111827" />
        <path d="m77 46-4 7m4-7 4 6m-4-6v8m0 0-5 9m5-9 5 9" stroke="#111827" strokeWidth="2.6" strokeLinecap="round" fill="none" />
        <path d="M62 65h5m4 0h4m4 0h4m4 0h5" stroke="#111827" strokeWidth="2.4" />
      </g>
    </svg>
  );
}

export function TrainingPicture() {
  return (
    <svg viewBox="0 0 120 88" {...svg}>
      <rect x="26" y="8" width="68" height="78" rx="9" fill="#0f66e6" />
      <rect x="33" y="17" width="54" height="62" rx="4" fill="#fff" />
      <path d="M46 6h7a7.5 7.5 0 0 1 14 0h7a3 3 0 0 1 3 3v5a3 3 0 0 1-3 3H46a3 3 0 0 1-3-3V9a3 3 0 0 1 3-3Z" fill="#0b4fb8" />
      <circle cx="60" cy="7.5" r="2.6" fill="#fff" />
      <g fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth="3.4">
        <path d="m40 32 4 4 7-8M40 49l4 4 7-8M40 66l4 4 7-8" stroke="#0f66e6" />
        <path d="M58 33h22M58 50h22M58 67h22" stroke="#86b4f3" />
      </g>
    </svg>
  );
}

export function ExamPicture() {
  return (
    <svg viewBox="0 0 120 88" {...svg}>
      <path d="M30 42v24c0 7 13 13 30 13s30-6 30-13V42z" fill="#0b4fb8" />
      <path d="M56.5 9.2a9 9 0 0 1 7 0l49 20.3c2.7 1.1 2.7 4.9 0 6L63.5 55.8a9 9 0 0 1-7 0L7.5 35.5c-2.7-1.1-2.7-4.9 0-6z" fill="#1f7bf2" />
      <path d="M60 32.5 98 42v20" fill="none" stroke="#f5b21a" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="98" cy="64" r="4.5" fill="#e09a00" />
      <path d="M94 67h8l3 16H91z" fill="#f5b21a" />
      <ellipse cx="60" cy="32.5" rx="6" ry="3" fill="#0b4fb8" />
    </svg>
  );
}
