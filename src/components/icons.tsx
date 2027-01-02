import type { ReactNode } from "react";

function icon(size: string, body: ReactNode, weight = 2, filled = false): ReactNode {
  return (
    <svg
      className={size}
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke={filled ? undefined : "currentColor"}
      strokeWidth={filled ? undefined : weight}
      strokeLinecap={filled ? undefined : "round"}
      strokeLinejoin={filled ? undefined : "round"}
    >
      {body}
    </svg>
  );
}

export const Icons = {
  calendar: icon(
    "w-5 h-5",
    <>
      <rect x="3" y="4" width="18" height="18" rx="3" />
      <path d="M16 2v4M8 2v4M3 10h18" />
    </>,
  ),
  note: icon(
    "w-5 h-5",
    <>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <path d="M14 2v6h6M8 13h8M8 17h5" />
    </>,
  ),
  timer: icon(
    "w-5 h-5",
    <>
      <circle cx="12" cy="13" r="8" />
      <path d="M12 9v4l2.5 2.5M9 2h6" />
    </>,
  ),
  settings: icon(
    "w-5 h-5",
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01A1.65 1.65 0 0 0 10 3.09V3a2 2 0 1 1 4 0v.09c0 .69.4 1.31 1.03 1.59a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01c.28.63.9 1.03 1.59 1.03H21a2 2 0 1 1 0 4h-.09c-.69 0-1.31.4-1.51 1z" />
    </>,
  ),
  plus: icon("w-6 h-6", <path d="M12 5v14M5 12h14" />, 2.4),
  plusSm: icon("w-3.5 h-3.5", <path d="M12 5v14M5 12h14" />, 2.5),
  close: icon("w-4 h-4", <path d="M18 6L6 18M6 6l12 12" />, 2.2),
  search: icon(
    "w-4 h-4",
    <>
      <circle cx="11" cy="11" r="8" />
      <path d="M21 21l-4.35-4.35" />
    </>,
  ),
  alert: icon(
    "w-4 h-4",
    <>
      <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
      <path d="M12 9v4M12 17h.01" />
    </>,
  ),
  bell: icon(
    "w-3.5 h-3.5",
    <>
      <path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
      <path d="M13.73 21a2 2 0 0 1-3.46 0" />
    </>,
  ),
  bellOff: icon(
    "w-3 h-3",
    <>
      <path d="M13.73 21a2 2 0 0 1-3.46 0" />
      <path d="M18.63 13A17.89 17.89 0 0 1 18 8" />
      <path d="M6.26 6.26A5.86 5.86 0 0 0 6 8c0 7-3 9-3 9h14" />
      <path d="M18 8a6 6 0 0 0-9.33-5" />
      <path d="M2 2l20 20" />
    </>,
  ),
  play: icon("w-4 h-4", <polygon points="6 4 20 12 6 20 6 4" />, 2, true),
  pause: icon(
    "w-4 h-4",
    <>
      <rect x="6" y="4" width="4" height="16" rx="1" />
      <rect x="14" y="4" width="4" height="16" rx="1" />
    </>,
    2,
    true,
  ),
  reset: icon(
    "w-4 h-4",
    <>
      <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
      <path d="M3 3v5h5" />
    </>,
    2.2,
  ),
  skip: icon(
    "w-4 h-4",
    <>
      <polygon points="5 4 15 12 5 20 5 4" />
      <rect x="17" y="4" width="2.5" height="16" rx="1" />
    </>,
    2,
    true,
  ),
  pin: icon(
    "w-3.5 h-3.5",
    <>
      <path d="M12 17v5M9 3h6l-1 7 3 3v2H7v-2l3-3-1-7z" />
    </>,
  ),
  trash: icon(
    "w-3.5 h-3.5",
    <>
      <polyline points="3 6 5 6 21 6" />
      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
      <path d="M10 11v6M14 11v6" />
    </>,
  ),
  edit: icon(
    "w-3.5 h-3.5",
    <>
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
    </>,
  ),
} satisfies Record<string, ReactNode>;

export const statusWifi = icon(
  "w-3.5 h-3.5",
  <path d="M12 18c1.1 0 2 .9 2 2s-.9 2-2 2-2-.9-2-2 .9-2 2-2zm-4.9-2.3l1.4 1.4C9.4 16.4 10.6 16 12 16s2.6.4 3.5 1.1l1.4-1.4C15.6 14.6 13.9 14 12 14s-3.6.6-4.9 1.7zm-2.8-2.8l1.4 1.4C7.3 13 9.5 12 12 12s4.7 1 6.3 2.3l1.4-1.4C17.7 11.1 15 10 12 10s-5.7 1.1-7.7 2.9z" />,
  2,
  true,
);

export const statusBattery = icon(
  "w-4 h-4",
  <>
    <path d="M16 7h-1V5h-6v2H8C6.9 7 6 7.9 6 9v10c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V9c0-1.1-.9-2-2-2zm0 12H8V9h8v10z" />
    <rect x="9" y="12" width="6" height="6" rx="1" />
  </>,
  2,
  true,
);
