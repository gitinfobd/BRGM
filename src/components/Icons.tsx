import type { SVGProps } from 'react';

export interface IconProps extends SVGProps<SVGSVGElement> {
  size?: number;
  title?: string;
}

export interface MadrasahSealProps extends SVGProps<SVGSVGElement> {
  size?: number;
  variant?: 'emerald' | 'brass' | 'monochrome' | 'light';
  title?: string;
}

function BaseIcon({
  size = 20,
  className = '',
  title,
  children,
  ...rest
}: IconProps & { children: React.ReactNode }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
      {...rest}
    >
      {title ? <title>{title}</title> : null}
      {children}
    </svg>
  );
}

export function MadrasahSeal({
  size = 48,
  variant = 'emerald',
  className = '',
  title = 'Begom Rokeya Girls Madrasah Seal',
  ...rest
}: MadrasahSealProps) {
  const palette = {
    emerald: { outer: '#0F3D34', accent: '#B07D2B', fill: '#FBF3E4', center: '#0F3D34' },
    brass: { outer: '#B07D2B', accent: '#8A5E19', fill: '#0F3D34', center: '#FBF3E4' },
    light: { outer: '#FFFDF9', accent: '#E5DCCB', fill: 'transparent', center: '#FFFDF9' },
    monochrome: { outer: 'currentColor', accent: 'currentColor', fill: 'none', center: 'currentColor' },
  }[variant];

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
      {...rest}
    >
      {title ? <title>{title}</title> : null}
      {/* Outer archival medallion ring */}
      <circle cx="32" cy="32" r="30" fill={palette.fill} stroke={palette.outer} strokeWidth="1.5" />
      <circle cx="32" cy="32" r="26.5" stroke={palette.accent} strokeWidth="1" strokeDasharray="2 2.2" />

      {/* 8-pointed Jamdani / Islamic geometric rosette */}
      <rect
        x="17"
        y="17"
        width="30"
        height="30"
        rx="2"
        stroke={palette.outer}
        strokeWidth="1.4"
      />
      <rect
        x="17"
        y="17"
        width="30"
        height="30"
        rx="2"
        transform="rotate(45 32 32)"
        stroke={palette.accent}
        strokeWidth="1.4"
      />

      {/* Inner scalloped circle */}
      <circle cx="32" cy="32" r="14.5" stroke={palette.outer} strokeWidth="1.15" />

      {/* Open heritage book motif */}
      <path
        d="M23.5 39.5c2.6-1.4 5.5-1.4 8.5.4 3-1.8 5.9-1.8 8.5-.4V30.5c-2.6-1.4-5.5-1.2-8.5.7-3-1.9-5.9-2.1-8.5-.7v9Z"
        stroke={palette.center}
        strokeWidth="1.35"
        strokeLinejoin="round"
      />
      <path d="M32 31.2v8.7" stroke={palette.center} strokeWidth="1.2" />

      {/* Crescent and rising star above the open book */}
      <path
        d="M34.2 21.8a4.2 4.2 0 1 1-4.6 5.6 3.5 3.5 0 0 0 4.6-5.6Z"
        fill={palette.accent}
      />
      <circle cx="35.1" cy="24.2" r="1.15" fill={palette.center} />

      {/* Four cardinal brass dots */}
      <circle cx="32" cy="7.5" r="1.2" fill={palette.accent} />
      <circle cx="56.5" cy="32" r="1.2" fill={palette.accent} />
      <circle cx="32" cy="56.5" r="1.2" fill={palette.accent} />
      <circle cx="7.5" cy="32" r="1.2" fill={palette.accent} />
    </svg>
  );
}

export function ArrowRightIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M5 12h14" />
      <path d="m13 6 6 6-6 6" />
    </BaseIcon>
  );
}

export function CheckIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M5 12.5 9.5 17 19 7" />
    </BaseIcon>
  );
}

export function CalendarIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <rect x="3.5" y="5" width="17" height="15.5" rx="2" />
      <path d="M8 3.5v3" />
      <path d="M16 3.5v3" />
      <path d="M3.5 10h17" />
      <path d="M8.5 14h2" />
      <path d="M13.5 14h2" />
    </BaseIcon>
  );
}

export function CoinIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M9.5 9.5h5" />
      <path d="M11 7.5v8a1.5 1.5 0 0 0 3 0" />
      <path d="M9.5 13h4" />
    </BaseIcon>
  );
}

export function MapPinIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M12 20.5s6.5-5.7 6.5-10.5a6.5 6.5 0 1 0-13 0c0 4.8 6.5 10.5 6.5 10.5Z" />
      <circle cx="12" cy="10" r="2.25" />
    </BaseIcon>
  );
}

export function PlusIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M12 5v14" />
      <path d="M5 12h14" />
    </BaseIcon>
  );
}

export function DownloadIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M12 4v11" />
      <path d="m7.5 10.5 4.5 4.5 4.5-4.5" />
      <path d="M4.5 19h15" />
    </BaseIcon>
  );
}

export function LockIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <rect x="5" y="10.5" width="14" height="10" rx="2" />
      <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
      <circle cx="12" cy="15.5" r="1" />
    </BaseIcon>
  );
}

export function ShieldIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M12 3.5 19 6.5v5c0 4.8-3 8.1-7 9.5-4-1.4-7-4.7-7-9.5v-5l7-3Z" />
      <path d="m9.2 12 2 2 3.8-4" />
    </BaseIcon>
  );
}

export function UsersIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <circle cx="9.5" cy="8.5" r="3" />
      <path d="M3.5 19a6 6 0 0 1 12 0" />
      <circle cx="16.5" cy="9.5" r="2.2" />
      <path d="M16.5 14a4.5 4.5 0 0 1 4 4.5" />
    </BaseIcon>
  );
}

export function SparkIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="m12 3.5 1.8 5.2L19 10.5l-5.2 1.8L12 17.5l-1.8-5.2L5 10.5l5.2-1.8L12 3.5Z" />
      <path d="M18.5 16.5v3" />
      <path d="M17 18h3" />
    </BaseIcon>
  );
}

export function PhoneIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M6.5 4h3l1.5 4-2 1.5a11.5 11.5 0 0 0 5.5 5.5l1.5-2 4 1.5v3a2 2 0 0 1-2 2C10.5 19.5 4.5 13.5 4.5 6a2 2 0 0 1 2-2Z" />
    </BaseIcon>
  );
}

export function MailIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <rect x="3.5" y="5.5" width="17" height="13" rx="2" />
      <path d="m4 7 8 6 8-6" />
    </BaseIcon>
  );
}

export function HomeIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M4 10.5 12 4l8 6.5" />
      <path d="M6 9.5V19a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V9.5" />
      <path d="M10 20v-5.5h4V20" />
    </BaseIcon>
  );
}

export function EditIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M12 20h8" />
      <path d="M16.2 4.3a2 2 0 0 1 2.8 2.8L8.5 17.6 4.5 18.5l.9-4L16.2 4.3Z" />
    </BaseIcon>
  );
}

export function CopyIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <rect x="9" y="9" width="10.5" height="10.5" rx="2" />
      <path d="M15 9V6.5a2 2 0 0 0-2-2H6.5a2 2 0 0 0-2 2V13a2 2 0 0 0 2 2H9" />
    </BaseIcon>
  );
}

export function SearchIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 4 4" />
    </BaseIcon>
  );
}

export function EyeOffIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M3 12s3.5-6 9-6c1.5 0 2.9.4 4.1 1" />
      <path d="M21 12s-3.5 6-9 6c-1.5 0-2.9-.4-4.1-1" />
      <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
      <path d="M4 4l16 16" />
    </BaseIcon>
  );
}

export function EyeIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6Z" />
      <circle cx="12" cy="12" r="2.7" />
    </BaseIcon>
  );
}

export function SignOutIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M9.5 4.5H6a1.5 1.5 0 0 0-1.5 1.5v12A1.5 1.5 0 0 0 6 19.5h3.5" />
      <path d="M14.5 16 19 12l-4.5-4" />
      <path d="M9.5 12H19" />
    </BaseIcon>
  );
}

export function AlertIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M10.4 4.5 3.3 17a1.8 1.8 0 0 0 1.6 2.7h14.2a1.8 1.8 0 0 0 1.6-2.7L13.6 4.5a1.8 1.8 0 0 0-3.2 0Z" />
      <path d="M12 9.5v4.5" />
      <circle cx="12" cy="16.6" r="0.5" fill="currentColor" />
    </BaseIcon>
  );
}

export function ClockIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5v4.8l3.2 1.9" />
    </BaseIcon>
  );
}

export function ShareIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <circle cx="17.5" cy="6" r="2.5" />
      <circle cx="6.5" cy="12" r="2.5" />
      <circle cx="17.5" cy="18" r="2.5" />
      <path d="m8.8 10.8 6.4-3.6" />
      <path d="m8.8 13.2 6.4 3.6" />
    </BaseIcon>
  );
}

export function ExternalLinkIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M14 4.5h5.5V10" />
      <path d="M10.5 13.5 19.5 4.5" />
      <path d="M19 14v4a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 18V7A1.5 1.5 0 0 1 6.5 5.5h4" />
    </BaseIcon>
  );
}

export function CloseIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M6 6l12 12" />
      <path d="M18 6 6 18" />
    </BaseIcon>
  );
}

export function MenuIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M4.5 7h15" />
      <path d="M4.5 12h15" />
      <path d="M4.5 17h15" />
    </BaseIcon>
  );
}
