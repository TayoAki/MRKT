"use client";

import {
  Butterfly,
  FacebookLogo,
  InstagramLogo,
  LinkedinLogo,
  MastodonLogo,
  ThreadsLogo,
  XLogo,
  YoutubeLogo,
  type Icon,
} from "@phosphor-icons/react";
import type { CSSProperties } from "react";
import { cn } from "@/lib/cn";
import { NETWORKS, type Channel, type Network } from "@/lib/mock/social";

/* Network brand glyphs (Phosphor, not official artwork — SITE_SPEC 10) and channel avatars. */

const GLYPHS: Record<Network, Icon> = {
  linkedin: LinkedinLogo,
  x: XLogo,
  instagram: InstagramLogo,
  threads: ThreadsLogo,
  bluesky: Butterfly,
  youtube: YoutubeLogo,
  mastodon: MastodonLogo,
  facebook: FacebookLogo,
};

export function NetworkGlyph({ network, size = 16, className }: { network: Network; size?: number; className?: string }) {
  const G = GLYPHS[network];
  return <G size={size} weight="fill" className={className} style={{ color: NETWORKS[network].color }} aria-hidden />;
}

/** White rounded badge holding the network glyph, hung off an avatar corner. */
export function NetworkBadge({ network, size, className }: { network: Network; size: number; className?: string }) {
  return (
    <span
      className={cn("absolute grid place-items-center bg-white shadow-[0_0_0_1px_rgba(20,36,52,.1),0_1px_2px_rgba(22,40,58,.12)]", className)}
      style={{ width: size, height: size, borderRadius: Math.max(3, Math.round(size / 3)) }}
    >
      <NetworkGlyph network={network} size={Math.round(size * 0.72)} />
    </span>
  );
}

/** Channel avatar: initials tile in the channel color + network badge. */
export function ChannelAvatar({
  channel,
  size = 36,
  radius = 8,
  badge,
  round,
  className,
  style,
}: {
  channel: Channel;
  size?: number;
  radius?: number;
  /** Badge size in px; omit for no badge. */
  badge?: number;
  round?: boolean;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <span className={cn("relative inline-block shrink-0", className)} style={{ width: size, height: size, ...style }}>
      <span
        aria-hidden
        className="grid size-full place-items-center font-semibold text-white select-none"
        style={{ background: channel.color, borderRadius: round ? 9999 : radius, fontSize: Math.max(7, Math.round(size * 0.36)) }}
      >
        {channel.avatarInitials}
      </span>
      {badge ? (
        <NetworkBadge
          network={channel.network}
          size={badge}
          className={round ? "-right-0.5 -bottom-0.5" : size <= 24 ? "-right-1 -bottom-1" : "-right-1 -bottom-1"}
        />
      ) : null}
    </span>
  );
}
