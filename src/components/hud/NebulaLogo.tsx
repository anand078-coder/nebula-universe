export function NebulaLogo({ className = 'h-7 w-7' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <circle
        cx="18"
        cy="18"
        r="15.5"
        stroke="currentColor"
        strokeOpacity="0.22"
        strokeWidth="1"
      />
      <ellipse
        cx="18"
        cy="18"
        rx="13.5"
        ry="5.2"
        transform="rotate(-28 18 18)"
        stroke="currentColor"
        strokeOpacity="0.6"
        strokeWidth="1.15"
      />
      <ellipse
        cx="18"
        cy="18"
        rx="13.5"
        ry="5.2"
        transform="rotate(32 18 18)"
        stroke="currentColor"
        strokeOpacity="0.32"
        strokeWidth="1"
      />
      <circle cx="18" cy="18" r="2.6" fill="currentColor" />
      <circle cx="27.2" cy="12.5" r="1.25" fill="#93c5fd" />
    </svg>
  );
}
