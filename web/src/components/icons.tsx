import type { SVGProps } from "react";

/** The app's icons: one weight of line, round ends, drawn on a 24 grid. */
function Icon({ children, ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {children}
    </svg>
  );
}

type P = SVGProps<SVGSVGElement>;

export const HomeIcon = (p: P) => (
  <Icon {...p}>
    <path d="M4 10.6 12 4l8 6.6V19a1 1 0 0 1-1 1h-4.2v-5.4H9.2V20H5a1 1 0 0 1-1-1z" />
  </Icon>
);

export const PlusIcon = (p: P) => (
  <Icon strokeWidth="2.4" {...p}>
    <path d="M12 5.5v13M5.5 12h13" />
  </Icon>
);

/** A stock certificate folder: what you hold. */
export const HoldingsIcon = (p: P) => (
  <Icon {...p}>
    <rect x="3.5" y="7" width="17" height="12.5" rx="2.2" />
    <path d="M8.5 7V5.6a1.6 1.6 0 0 1 1.6-1.6h3.8a1.6 1.6 0 0 1 1.6 1.6V7M3.5 12.5h17" />
  </Icon>
);

export const ShareIcon = (p: P) => (
  <Icon {...p}>
    <path d="M12 15V4M7.8 7.8 12 3.6l4.2 4.2M5 13v5.4A1.6 1.6 0 0 0 6.6 20h10.8a1.6 1.6 0 0 0 1.6-1.6V13" />
  </Icon>
);

export const SoundOnIcon = (p: P) => (
  <Icon {...p}>
    <path d="M4 9.6v4.8h3.3L12 18.5v-13L7.3 9.6zM15.6 9a4.2 4.2 0 0 1 0 6M18.2 6.4a8 8 0 0 1 0 11.2" />
  </Icon>
);

export const SoundOffIcon = (p: P) => (
  <Icon {...p}>
    <path d="M4 9.6v4.8h3.3L12 18.5v-13L7.3 9.6zM16 9.5l5 5M21 9.5l-5 5" />
  </Icon>
);

/** People who bought through a call. */
export const BuyersIcon = (p: P) => (
  <Icon {...p}>
    <circle cx="9" cy="8.4" r="3.2" />
    <path d="M3.2 19.2a5.8 5.8 0 0 1 11.6 0M15.6 5.5a3.2 3.2 0 0 1 0 5.8M17.4 14.2a5.6 5.6 0 0 1 3.4 5" />
  </Icon>
);

export const PlayIcon = (p: P) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...p}>
    <path d="M7 4.6v14.8a1 1 0 0 0 1.5.9l12.3-7.4a1 1 0 0 0 0-1.8L8.5 3.7A1 1 0 0 0 7 4.6z" />
  </svg>
);

export const CloseIcon = (p: P) => (
  <Icon strokeWidth="2.4" {...p}>
    <path d="m6 6 12 12M18 6 6 18" />
  </Icon>
);

export const UpIcon = (p: P) => (
  <Icon strokeWidth="2.2" {...p}>
    <path d="m6 14.5 6-6 6 6" />
  </Icon>
);

export const DownIcon = (p: P) => (
  <Icon strokeWidth="2.2" {...p}>
    <path d="m6 9.5 6 6 6-6" />
  </Icon>
);

export const VideoIcon = (p: P) => (
  <Icon {...p}>
    <rect x="3.5" y="6" width="12" height="12" rx="2.4" />
    <path d="m15.5 10.6 5-2.8v8.4l-5-2.8" />
  </Icon>
);
