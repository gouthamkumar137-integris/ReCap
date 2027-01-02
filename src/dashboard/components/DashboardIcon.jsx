const ICON_PATHS = {
  overview: (
    <>
      <rect x="3.5" y="3.5" width="7" height="7" rx="1.6" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="1.6" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="1.6" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="1.6" />
    </>
  ),
  projects: (
    <path d="M3.5 7.5a2 2 0 0 1 2-2h3.8l2 2h7.2a2 2 0 0 1 2 2v7.5a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z" />
  ),
  checkpoints: (
    <>
      <path d="M6.5 3.5h11A1.5 1.5 0 0 1 19 5v15.2l-7-4-7 4V5a1.5 1.5 0 0 1 1.5-1.5z" />
      <path d="M9 8.5h6" />
    </>
  ),
  compare: (
    <>
      <path d="M8 5 4 9l4 4" />
      <path d="M4 9h16" />
      <path d="m16 19 4-4-4-4" />
      <path d="M20 15H4" />
    </>
  ),
  settings: (
    <>
      <path d="M12 3.2 5.5 6v5.2c0 4.2 2.7 8 6.5 9.6 3.8-1.6 6.5-5.4 6.5-9.6V6z" />
      <path d="m9.2 12 1.8 1.8 3.8-4" />
    </>
  ),
};

export default function DashboardIcon({ name, size = 18 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {ICON_PATHS[name] ?? ICON_PATHS.overview}
    </svg>
  );
}
