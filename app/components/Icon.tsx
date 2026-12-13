// A drawn line icon from lib/icons (no emoji anywhere in the realm).
import { ICONS, type IconName } from "@/lib/icons";

export default function Icon({ name, size = 18, className, stroke = 1.9 }: { name: IconName; size?: number; className?: string; stroke?: number }) {
  return (
    <svg className={className ? `ico ${className}` : "ico"} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={ICONS[name]} />
    </svg>
  );
}
