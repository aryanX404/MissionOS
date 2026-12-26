// The logo's kitty in the app's blue colours, without her yellow tile (yellow is
// for the logo only). Cut off flat below the chin so she can sit on a panel.
const Kitty = ({ className }) => (
  <svg className={className} viewBox="8 13 48 43" aria-hidden="true">
    <path
      d="M11 70V20.5c0-4.6 5-6.6 8.2-3.6l6.8 6.3a22 22 0 0 1 12 0l6.8-6.3c3.2-3 8.2-1 8.2 3.6V70Z"
      fill="var(--panel-ink)"
    />
    <g fill="var(--on-accent)">
      <circle cx="23.5" cy="38" r="7" />
      <circle cx="40.5" cy="38" r="7" />
    </g>
    <g fill="var(--panel-ink)">
      <circle cx="25" cy="37" r="3.5" />
      <circle cx="42" cy="37" r="3.5" />
    </g>
    <path d="M27.5 49.5c2.5 3.2 6.5 3.2 9 0" fill="none" stroke="var(--on-accent)" strokeWidth="3" strokeLinecap="round" />
  </svg>
);

export default Kitty;
