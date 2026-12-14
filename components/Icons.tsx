import type { SVGProps } from "react";

type P = SVGProps<SVGSVGElement> & { size?: number };

function Base({ size = 20, children, ...rest }: P & { children: React.ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...rest}
    >
      {children}
    </svg>
  );
}

export const IconUser = (p: P) => (
  <Base {...p}><circle cx="12" cy="8" r="4" /><path d="M4 20c1.5-3.5 4.5-5 8-5s6.5 1.5 8 5" /></Base>
);
export const IconId = (p: P) => (
  <Base {...p}><rect x="3" y="5" width="18" height="14" rx="3" /><circle cx="9" cy="11" r="2" /><path d="M6 16c.6-1.3 1.7-2 3-2s2.4.7 3 2M14.5 10H18M14.5 13.5H17" /></Base>
);
export const IconArrowRight = (p: P) => (
  <Base {...p}><path d="M5 12h14M13 6l6 6-6 6" /></Base>
);
export const IconArrowLeft = (p: P) => (
  <Base {...p}><path d="M19 12H5M11 6l-6 6 6 6" /></Base>
);
export const IconChevronDown = (p: P) => (
  <Base {...p}><path d="M6 9l6 6 6-6" /></Base>
);
export const IconPlus = (p: P) => (
  <Base {...p}><path d="M12 5v14M5 12h14" /></Base>
);
export const IconEdit = (p: P) => (
  <Base {...p}><path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4z" /><path d="M13.5 6.5l4 4" /></Base>
);
export const IconTrash = (p: P) => (
  <Base {...p}><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" /></Base>
);
export const IconSearch = (p: P) => (
  <Base {...p}><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></Base>
);
export const IconDownload = (p: P) => (
  <Base {...p}><path d="M12 4v11M7 10l5 5 5-5M5 20h14" /></Base>
);
export const IconUpload = (p: P) => (
  <Base {...p}><path d="M12 16V5M7 10l5-5 5 5M5 20h14" /></Base>
);
export const IconLogout = (p: P) => (
  <Base {...p}><path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 16l-4-4 4-4M6 12h10" /></Base>
);
export const IconClock = (p: P) => (
  <Base {...p}><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></Base>
);
export const IconCheck = (p: P) => (
  <Base {...p}><path d="M5 12.5l4.5 4.5L19 7.5" /></Base>
);
export const IconX = (p: P) => (
  <Base {...p}><path d="M6 6l12 12M18 6L6 18" /></Base>
);
export const IconLock = (p: P) => (
  <Base {...p}><rect x="5" y="10.5" width="14" height="10" rx="2.5" /><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" /></Base>
);
export const IconShield = (p: P) => (
  <Base {...p}><path d="M12 3l7.5 3v5.5c0 4.5-3.2 8-7.5 9.5-4.3-1.5-7.5-5-7.5-9.5V6L12 3z" /><path d="M9 12l2 2 4-4" /></Base>
);
export const IconCpu = (p: P) => (
  <Base {...p}><rect x="6" y="6" width="12" height="12" rx="2.5" /><rect x="9.5" y="9.5" width="5" height="5" rx="1" /><path d="M9 2.5V6M15 2.5V6M9 18v3.5M15 18v3.5M2.5 9H6M2.5 15H6M18 9h3.5M18 15h3.5" /></Base>
);
export const IconGrid = (p: P) => (
  <Base {...p}><rect x="4" y="4" width="7" height="7" rx="2" /><rect x="13" y="4" width="7" height="7" rx="2" /><rect x="4" y="13" width="7" height="7" rx="2" /><rect x="13" y="13" width="7" height="7" rx="2" /></Base>
);
export const IconList = (p: P) => (
  <Base {...p}><path d="M9 6h11M9 12h11M9 18h11" /><circle cx="4.5" cy="6" r="1" /><circle cx="4.5" cy="12" r="1" /><circle cx="4.5" cy="18" r="1" /></Base>
);
export const IconHistory = (p: P) => (
  <Base {...p}><path d="M3.5 12a8.5 8.5 0 1 0 2.5-6L3.5 8.5" /><path d="M3.5 4v4.5H8M12 8v4l3 2" /></Base>
);
export const IconSettings = (p: P) => (
  <Base {...p}><path d="M4 7h10M18 7h2M4 17h4M12 17h8" /><circle cx="16" cy="7" r="2" /><circle cx="10" cy="17" r="2" /></Base>
);
export const IconEye = (p: P) => (
  <Base {...p}><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" /><circle cx="12" cy="12" r="3" /></Base>
);
export const IconAlert = (p: P) => (
  <Base {...p}><path d="M12 4l9 16H3l9-16z" /><path d="M12 10v4M12 17.2v.1" /></Base>
);
export const IconInfo = (p: P) => (
  <Base {...p}><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 7.8v.1" /></Base>
);
export const IconFile = (p: P) => (
  <Base {...p}><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5z" /><path d="M14 3v5h5M9 13h6M9 17h4" /></Base>
);
export const IconUsers = (p: P) => (
  <Base {...p}><circle cx="9" cy="8.5" r="3.5" /><path d="M2.5 20c1-3 3.5-4.5 6.5-4.5s5.5 1.5 6.5 4.5" /><path d="M16 5.2a3.5 3.5 0 0 1 0 6.6M18 15.5c1.7.6 2.9 2 3.5 4.5" /></Base>
);
export const IconChart = (p: P) => (
  <Base {...p}><path d="M4 20V10M10 20V4M16 20v-7M21 20H3" /></Base>
);
export const IconMenu = (p: P) => (
  <Base {...p}><path d="M4 7h16M4 12h16M4 17h16" /></Base>
);
export const IconFlag = (p: P) => (
  <Base {...p}><path d="M5 21V4M5 4h11l-2 4 2 4H5" /></Base>
);
export const IconVideo = (p: P) => (
  <Base {...p}><rect x="3" y="6" width="13" height="12" rx="3" /><path d="M16 10.5l5-3v9l-5-3" /></Base>
);
export const IconVideoOff = (p: P) => (
  <Base {...p}><path d="M16 13.5l5 3v-9l-5 3M8 6h5a3 3 0 0 1 3 3v4M16 16.5A3 3 0 0 1 13 18H6a3 3 0 0 1-3-3V9a3 3 0 0 1 2-2.8M3 3l18 18" /></Base>
);
export const IconRefresh = (p: P) => (
  <Base {...p}><path d="M20 11a8 8 0 0 0-14.5-4.5L4 8M4 4v4h4M4 13a8 8 0 0 0 14.5 4.5L20 16M20 20v-4h-4" /></Base>
);
