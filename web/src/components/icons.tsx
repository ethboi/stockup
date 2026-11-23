import type { SVGProps } from "react";

type P = SVGProps<SVGSVGElement>;

/** Line icons: one weight of line, round ends, drawn on a 24 grid. */
function Line({ children, ...props }: P) {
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

/** Solid icons, for the ones that sit on top of video and have to hold there. */
function Solid({ children, ...props }: P) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...props}>
      {children}
    </svg>
  );
}

export const HomeIcon = (p: P) => (
  <Solid {...p}>
    <path d="M11.3 3.3a1.1 1.1 0 0 1 1.4 0l7.9 6.6c.25.2.4.52.4.85V19.5A1.5 1.5 0 0 1 19.5 21h-3.6a.9.9 0 0 1-.9-.9v-4.2a.9.9 0 0 0-.9-.9H9.9a.9.9 0 0 0-.9.9v4.2a.9.9 0 0 1-.9.9H4.5A1.5 1.5 0 0 1 3 19.5v-8.75c0-.33.15-.64.4-.85z" />
  </Solid>
);

export const PlusIcon = (p: P) => (
  <Line strokeWidth="2.6" {...p}>
    <path d="M12 5.5v13M5.5 12h13" />
  </Line>
);

/** A case: what you hold. */
export const HoldingsIcon = (p: P) => (
  <Solid {...p}>
    <path d="M9.6 3.5A2.1 2.1 0 0 0 7.5 5.6V7H5a2.5 2.5 0 0 0-2.5 2.5v1.9h19V9.500A2.5 2.5 0 0 0 19 7h-2.500V5.6a2.1 2.1 0 0 0-2.100-2.100zm5.100 3.500h-5.400V5.600c0-.17.130-.300.300-.300h4.800c.170 0 .300.130.300.300zM2.500 13.200h6.800v.700a1 1 0 0 0 1 1h3.400a1 1 0 0 0 1-1v-.700h6.800V18A2.500 2.500 0 0 1 19 20.500H5A2.500 2.500 0 0 1 2.500 18z" />
  </Solid>
);

export const ShareIcon = (p: P) => (
  <Solid {...p}>
    <path d="M13.6 4.300c0-.900 1.080-1.360 1.730-.740l7 6.700a1.030 1.030 0 0 1 0 1.480l-7 6.700c-.650.620-1.730.160-1.730-.740v-3.180c-4.600-.170-7.900 1.150-10.200 4.330-.420.580-1.340.230-1.270-.490.600-6.400 4.500-10.600 11.470-11.100z" />
  </Solid>
);

export const SoundOnIcon = (p: P) => (
  <svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true" {...p}>
    <path stroke="none" d="M11.300 4.300a1 1 0 0 1 1.700.700v14a1 1 0 0 1-1.700.700L7 15.500H4.500A1.500 1.500 0 0 1 3 14v-4a1.500 1.500 0 0 1 1.500-1.500H7z" />
    <path fill="none" d="M16 9.200a4 4 0 0 1 0 5.600M18.600 6.600a7.700 7.700 0 0 1 0 10.800" />
  </svg>
);

export const SoundOffIcon = (p: P) => (
  <svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true" {...p}>
    <path stroke="none" d="M11.300 4.300a1 1 0 0 1 1.700.700v14a1 1 0 0 1-1.700.700L7 15.500H4.500A1.500 1.500 0 0 1 3 14v-4a1.500 1.500 0 0 1 1.500-1.500H7z" />
    <path fill="none" d="m16.500 9.500 5 5M21.500 9.500l-5 5" />
  </svg>
);

/** People who bought through a call. */
export const BuyersIcon = (p: P) => (
  <Solid {...p}>
    <circle cx="9" cy="8" r="3.700" />
    <path d="M2.200 19.100C2.200 15.700 5.200 13.400 9 13.400s6.800 2.300 6.800 5.700c0 .770-.620 1.400-1.400 1.400H3.600c-.770 0-1.400-.630-1.400-1.400z" />
    <path d="M16.100 11.600a3.300 3.300 0 1 0-1.300-6.330 5.400 5.400 0 0 1 .200 5.530c.330.500.700.800 1.100.800zM17.500 20.500h2.900c.770 0 1.400-.630 1.400-1.400 0-2.900-2.100-4.900-5-5.400a7.200 7.200 0 0 1 1.200 4.100c0 1-.200 1.900-.500 2.700z" />
  </Solid>
);

export const PlayIcon = (p: P) => (
  <Solid {...p}>
    <path d="M7 4.600v14.800a1 1 0 0 0 1.500.900l12.300-7.400a1 1 0 0 0 0-1.800L8.500 3.700A1 1 0 0 0 7 4.600z" />
  </Solid>
);

/** A tick: the creator holds the stock. */
export const CheckIcon = (p: P) => (
  <Line strokeWidth="3" {...p}>
    <path d="m5.500 12.500 4.200 4.200 8.800-9.400" />
  </Line>
);

export const CloseIcon = (p: P) => (
  <Line strokeWidth="2.400" {...p}>
    <path d="m6 6 12 12M18 6 6 18" />
  </Line>
);

export const UpIcon = (p: P) => (
  <Line strokeWidth="2.200" {...p}>
    <path d="m6 14.500 6-6 6 6" />
  </Line>
);

export const DownIcon = (p: P) => (
  <Line strokeWidth="2.200" {...p}>
    <path d="m6 9.500 6 6 6-6" />
  </Line>
);

export const VideoIcon = (p: P) => (
  <Line {...p}>
    <rect x="3.500" y="6" width="12" height="12" rx="2.400" />
    <path d="m15.500 10.600 5-2.800v8.400l-5-2.800" />
  </Line>
);

/** A filled triangle pointing up: a price that rose. */
export const RiseIcon = (p: P) => (
  <Solid {...p}>
    <path d="M10.7 5.2a1.5 1.5 0 0 1 2.6 0l7.5 12.6a1.5 1.5 0 0 1-1.300 2.2H4.500a1.500 1.500 0 0 1-1.300-2.200z" />
  </Solid>
);

/** The same pointing down: a price that fell. */
export const FallIcon = (p: P) => (
  <Solid {...p}>
    <path d="M13.300 18.800a1.500 1.500 0 0 1-2.600 0L3.200 6.200A1.500 1.500 0 0 1 4.500 4h15a1.500 1.500 0 0 1 1.300 2.200z" />
  </Solid>
);

/** The rankings: a podium. */
export const TopIcon = (p: P) => (
  <Solid {...p}>
    <path d="M9 7.6A1.6 1.6 0 0 1 10.6 6h2.8A1.6 1.6 0 0 1 15 7.6V21H9zM2.5 12.6A1.6 1.6 0 0 1 4.1 11H7.5v10H4.1a1.6 1.6 0 0 1-1.6-1.6zM16.5 14h3.4a1.6 1.6 0 0 1 1.6 1.6v3.8a1.6 1.6 0 0 1-1.6 1.6h-3.4z" />
  </Solid>
);

/** A person: the visitor's own page. */
export const ProfileIcon = (p: P) => (
  <Solid {...p}>
    <path d="M12 3a4.3 4.3 0 1 1 0 8.6A4.3 4.3 0 0 1 12 3zM4 19.6c0-3.4 3.6-6 8-6s8 2.6 8 6c0 .8-.6 1.4-1.4 1.4H5.4c-.8 0-1.4-.6-1.4-1.4z" />
  </Solid>
);

/** A card held up at a tilt: the collectible card of a clip. */
export const CardIcon = (p: P) => (
  <Solid {...p}>
    <path d="M7.6 3.2a2 2 0 0 1 2.3-1.6l8.6 1.5a2 2 0 0 1 1.6 2.3l-2.5 14.2a2 2 0 0 1-2.3 1.6l-8.6-1.5a2 2 0 0 1-1.6-2.3zm3.1 1.9a.8.8 0 0 0-.93.65L8.3 14.1a.8.8 0 0 0 .65.93l6.1 1.07a.8.8 0 0 0 .93-.65l1.47-8.35a.8.8 0 0 0-.65-.93z" />
    <path d="M5.2 6.4 4 13.3a2 2 0 0 0 1.4 2.3l.55.16-.2-1.2a3.5 3.5 0 0 1 .03-1.1z" opacity=".55" />
  </Solid>
);
