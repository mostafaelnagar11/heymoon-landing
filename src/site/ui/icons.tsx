/* The site's icons, through the design system's registry (tool-web-core Icon), so the
   landing ships no icon package of its own. Each keeps the Phosphor component's name
   the prototype used. Four had no registry entry: PenNib → pencil, Brain → sparkle,
   UserFocus → target, and At is the "@" itself, set in type. */
import {
  Icon,
  type IconName,
  type IconProps,
} from "@moontech-org/tool-web-core/ui/icon";

type GlyphProps = Omit<IconProps, "name">;

const glyph = (name: IconName) => {
  const Glyph = (props: GlyphProps) => <Icon name={name} {...props} />;
  Glyph.displayName = name;
  return Glyph;
};

export type IconComponent = ReturnType<typeof glyph>;

export const Globe = glyph("globe");
export const ArrowUp = glyph("arrow-up");
export const Check = glyph("check");
export const Lock = glyph("lock");
export const Pause = glyph("pause");
export const Play = glyph("play");
export const X = glyph("x");
export const InstagramLogo = glyph("instagram-logo");
export const TiktokLogo = glyph("tiktok-logo");
export const SnapchatLogo = glyph("snapchat-logo");
export const FacebookLogo = glyph("facebook-logo");
export const XLogo = glyph("x-logo");
export const Storefront = glyph("storefront");
export const UserFocus = glyph("target");
export const UsersThree = glyph("users-three");
export const Handshake = glyph("handshake");
export const ShieldCheck = glyph("shield-check");
export const PenNib = glyph("pencil");
export const Megaphone = glyph("megaphone");
export const ChartLineUp = glyph("chart-line-up");
export const Brain = glyph("sparkle");

/** The handle field's mark: the "@" a handle starts with, at an icon's size. */
export function At({
  size = 16,
  className,
  ...rest
}: {
  size?: number;
  className?: string;
  "aria-hidden"?: boolean;
  "data-on"?: string;
}) {
  return (
    <span
      aria-hidden="true"
      {...rest}
      className={`inline-grid place-items-center font-medium leading-none ${className ?? ""}`}
      style={{ width: size, height: size, fontSize: size * 0.95 }}
    >
      @
    </span>
  );
}
