// The MissionOS kitty: her ears and head make the M.
// The same drawing is in public/favicon.svg and public/icons/.
const Logo = ({ size = 32 }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" style={{ flexShrink: 0, borderRadius: "25%" }}>
    <rect width="64" height="64" fill="#ffd23f" />
    <path d="M11 70V20.5c0-4.6 5-6.6 8.2-3.6l6.8 6.3a22 22 0 0 1 12 0l6.8-6.3c3.200-3 8.2-1 8.2 3.6V70Z" fill="#231f3a" />
    <g fill="#fff6df">
      <circle cx="23.5" cy="38" r="7" />
      <circle cx="40.5" cy="38" r="7" />
    </g>
    <g fill="#231f3a">
      <circle cx="25" cy="37" r="3.5" />
      <circle cx="42" cy="37" r="3.5" />
    </g>
    <path d="M27.5 49.5c2.5 3.2 6.5 3.2 9 0" fill="none" stroke="#ffd23f" strokeWidth="3" strokeLinecap="round" />
  </svg>
);

export default Logo;
