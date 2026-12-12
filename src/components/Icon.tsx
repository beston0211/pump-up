import type { ReactNode } from "react";

/** Small, chunky icons. Filled shapes use the current text colour. */
const S = { fill: "none", stroke: "currentColor", strokeWidth: 3, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const paths: Record<string, ReactNode> = {
  phone: <path d="M6.6 10.8a15.1 15.1 0 006.6 6.6l2.2-2.2a1 1 0 011-.25c1.1.37 2.3.57 3.6.57a1 1 0 011 1V20a1 1 0 01-1 1A17 17 0 013 4a1 1 0 011-1h3.5a1 1 0 011 1c0 1.25.2 2.45.57 3.57a1 1 0 01-.25 1.02l-2.2 2.2z" />,
  bars: (
    <>
      <rect x="3" y="11" width="5" height="10" rx="1.5" />
      <rect x="9.5" y="3" width="5" height="18" rx="1.5" />
      <rect x="16" y="8" width="5" height="13" rx="1.5" />
    </>
  ),
  trend: (
    <>
      <path {...S} d="M3 17l6-6 4 4 7-8" />
      <path {...S} d="M15 7h5v5" />
    </>
  ),
  chat: <path d="M4 4h16a2 2 0 012 2v9a2 2 0 01-2 2h-9l-5 4v-4H4a2 2 0 01-2-2V6a2 2 0 012-2z" />,
  check: <path {...S} d="M5 12.5l4.5 4.5L19 7.5" />,
  clock: (
    <>
      <circle {...S} cx="12" cy="12" r="9" />
      <path {...S} d="M12 7.5V12l3 2" />
    </>
  ),
  x: <path {...S} d="M6 6l12 12M18 6L6 18" />,
  back: <path {...S} d="M14 6l-6 6 6 6" />,
  next: <path {...S} d="M10 6l6 6-6 6" />,
  speaker: (
    <>
      <path d="M4 9v6h4l5 4V5L8 9H4z" />
      <path {...S} strokeWidth={2.5} d="M16.5 8.5a5 5 0 010 7" />
    </>
  ),
  heart: <path d="M12 20.5s-8-4.9-8-10.4A4.6 4.6 0 0112 7.4a4.6 4.6 0 018 2.7c0 5.5-8 10.4-8 10.4z" />,
  person: (
    <>
      <circle cx="12" cy="8" r="4.2" />
      <path d="M4 21a8 8 0 0116 0z" />
    </>
  ),
  plus: <path {...S} strokeWidth={3.5} d="M12 5v14M5 12h14" />,
  minus: <path {...S} strokeWidth={3.5} d="M5 12h14" />,
  alert: <path {...S} d="M12 6v7M12 18v.2" strokeWidth={3.5} />,
  pulse: <path {...S} d="M2.5 12h4l2.5-6 4 12 2.5-6h6" />,
  star: <path d="M12 2.8l2.8 5.8 6.4.9-4.7 4.4 1.2 6.3L12 17.2l-5.7 3 1.2-6.3L2.8 9.5l6.4-.9z" />,
  flag: <path d="M5 2.5a1.5 1.5 0 013 0V3h10.2a1 1 0 01.8 1.6L16.3 8l2.7 3.4a1 1 0 01-.8 1.6H8v8.5a1.5 1.5 0 01-3 0z" />,
  pin: <path d="M12 2a7 7 0 00-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 00-7-7zm0 9.5A2.5 2.5 0 1112 6.5a2.5 2.5 0 010 5z" />,
  search: (
    <>
      <circle {...S} cx="10.5" cy="10.5" r="6" />
      <path {...S} d="M15.5 15.5L20 20" />
    </>
  ),
};

export default function Icon({ name, size = 22 }: { name: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      {paths[name]}
    </svg>
  );
}
