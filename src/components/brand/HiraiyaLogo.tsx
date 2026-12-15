import { cn } from "@/lib/utils/cn";

export type HiraiyaLogoVariant = "wordmark" | "wordmark-reverse" | "emblem";

interface HiraiyaLogoProps {
  variant?: HiraiyaLogoVariant;
  className?: string;
  alt?: string;
}

const ASSET_MAP: Record<
  HiraiyaLogoVariant,
  { src: string; width: number; height: number; defaultHeightClass: string }
> = {
  wordmark: {
    src: "/brand/hiraiya-wordmark.svg",
    width: 682,
    height: 116,
    defaultHeightClass: "h-6 w-auto",
  },
  "wordmark-reverse": {
    src: "/brand/hiraiya-wordmark-reverse.svg",
    width: 682,
    height: 116,
    defaultHeightClass: "h-6 w-auto",
  },
  emblem: {
    src: "/brand/hiraiya-emblem.svg",
    width: 124,
    height: 100,
    defaultHeightClass: "h-7 w-auto",
  },
};

/**
 * Renders the official, unmodified HIRAIYA SVG assets from /public/brand/.
 * Never reconstructs or alters vector paths, viewBox, or brand fills.
 */
export function HiraiyaLogo({
  variant = "wordmark",
  className,
  alt = "HIRAIYA",
}: HiraiyaLogoProps) {
  const asset = ASSET_MAP[variant];

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={asset.src}
      width={asset.width}
      height={asset.height}
      alt={alt}
      decoding="async"
      className={cn("select-none object-contain", asset.defaultHeightClass, className)}
    />
  );
}
