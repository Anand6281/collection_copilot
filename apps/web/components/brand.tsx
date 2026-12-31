/** The logo and name. Same drawing as app/icon.svg, which browsers show on the tab. */
export function Brand() {
  return <p className="brand">
    <svg viewBox="0 0 64 64" width="28" height="28" aria-hidden="true">
      <rect width="64" height="64" rx="15" fill="#0b6b45" />
      <g transform="translate(32 32) scale(1.18) translate(-32.4 -31.8)" fill="none" strokeWidth="6.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M37.25 15.83A17 17 0 1 0 48.94 33.48" stroke="#a7e8c6" />
        <path d="M24.5 31.5l7 7L49 19.5" stroke="#fff" />
      </g>
    </svg>Collections Copilot</p>;
}
