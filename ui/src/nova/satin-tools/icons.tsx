// Module m's tool icons (24 × 24, drawn with the text colour like the rail's
// other icons, legible at 16 px).

/** «Dividi e dirigi» (26/11): a lowercase «a» cut in pieces: belly, stem and arch, two cut lines between them. */
export function SplitIcon({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" data-nova-icon="m.split">
      {/* the belly */}
      <path data-part="letter" d="M14.37 12.56A4.6 4.6 0 1 0 14.37 17.84" />
      {/* the arch and the stem */}
      <path data-part="letter" d="M6.3 7.9A5.2 5.2 0 0 1 17 9.4V20.6" />
      {/* the cut lines, between belly and stem */}
      <path data-part="cut" d="M12.6 11.3 18.6 13.2" strokeWidth={1.3} />
      <path data-part="cut" d="M12.6 19.1 18.6 17.2" strokeWidth={1.3} />
    </svg>
  );
}

/** «Angoli» (rev 2267): a satin column turning a sharp corner, the corner's marker on it. */
export function CornerIcon({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" data-nova-icon="m.corners">
      {/* the column: its two edges turning the corner */}
      <path data-part="column" d="M4 21V4H21" />
      <path data-part="column" d="M9 21V9H21" />
      {/* the corner's marker */}
      <circle data-part="marker" cx="6.5" cy="6.5" r="2.6" fill="currentColor" stroke="none" />
    </svg>
  );
}
