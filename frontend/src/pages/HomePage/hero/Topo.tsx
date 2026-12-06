export function Topo() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 700 300"
      preserveAspectRatio="none"
      fill="none"
      stroke="var(--pastel-sky)"
      className="pointer-events-none absolute inset-0 -z-10 size-full opacity-[0.09] [mask-image:linear-gradient(to_right,black_40%,transparent_78%)]"
    >
      <path d="M-20 30C100 0 200 80 330 45S560 -10 720 30" />
      <path d="M-20 80C110 45 210 130 345 90S570 35 720 80" />
      <path d="M-20 130C120 90 220 180 360 135S580 80 720 130" />
      <path d="M-20 180C130 135 230 230 375 180S590 125 720 180" />
      <path d="M-20 230C140 180 240 280 390 225S600 170 720 230" />
      <path d="M-20 280C150 225 250 330 405 270S610 215 720 280" />
    </svg>
  )
}
