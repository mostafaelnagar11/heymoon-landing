/* The design system's Icon (tool-web-core ui/icon), cut to the glyphs the landing
   uses, straight from Phosphor (the registry's own source). */
import {
  ArrowUpIcon, ChartLineUpIcon, CheckIcon, FacebookLogoIcon, GlobeIcon, HandshakeIcon, InstagramLogoIcon,
  LockIcon, MegaphoneIcon, PauseIcon, PencilIcon, PlayIcon, ShieldCheckIcon, SnapchatLogoIcon,
  SparkleIcon, StorefrontIcon, TargetIcon, TiktokLogoIcon, UsersThreeIcon, XIcon, XLogoIcon,
} from "@phosphor-icons/react/ssr";
import type { ComponentPropsWithoutRef, RefAttributes } from "react";

const icons = {
  "arrow-up": ArrowUpIcon, "chart-line-up": ChartLineUpIcon, check: CheckIcon, "facebook-logo": FacebookLogoIcon, globe: GlobeIcon,
  handshake: HandshakeIcon, "instagram-logo": InstagramLogoIcon, lock: LockIcon, megaphone: MegaphoneIcon,
  pause: PauseIcon, pencil: PencilIcon, play: PlayIcon, "shield-check": ShieldCheckIcon,
  "snapchat-logo": SnapchatLogoIcon, sparkle: SparkleIcon, storefront: StorefrontIcon, target: TargetIcon,
  "tiktok-logo": TiktokLogoIcon, "users-three": UsersThreeIcon, x: XIcon, "x-logo": XLogoIcon,
} as const;

export type IconName = keyof typeof icons;
export type IconWeight = "thin" | "light" | "regular" | "bold" | "fill" | "duotone";
export type IconProps = {
  name: IconName;
  alt?: string;
  color?: string;
  size?: string | number;
  weight?: IconWeight;
  mirrored?: boolean;
} & Omit<ComponentPropsWithoutRef<"svg">, "name" | "color"> &
  RefAttributes<SVGSVGElement>;

export function Icon({ name, ...props }: IconProps) {
  const Comp = icons[name];
  return <Comp data-slot="icon" data-icon={name} {...props} />;
}
