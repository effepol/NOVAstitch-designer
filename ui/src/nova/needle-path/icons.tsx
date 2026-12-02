// Module d's tool icon (24 × 24, drawn with the text colour like the rail's
// other icons, legible at 16 px).

/** «Manual» (02/12): three straight stitches and a dot at each needle penetration. */
export function ManualIcon({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" data-nova-icon="d.manual">
      {/* the stitches */}
      <path data-part="stitch" d="M4 18 9 6 15 17 20 7" />
      {/* the penetrations */}
      <g data-part="needle" fill="currentColor" stroke="none">
        <circle cx="4" cy="18" r="2.6" />
        <circle cx="9" cy="6" r="2.6" />
        <circle cx="15" cy="17" r="2.6" />
        <circle cx="20" cy="7" r="2.6" />
      </g>
    </svg>
  );
}
