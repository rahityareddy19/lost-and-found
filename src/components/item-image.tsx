import Image, { type ImageProps } from "next/image";

type ItemImageProps = Omit<ImageProps, "width" | "height"> & {
  width?: number;
  height?: number;
};

/**
 * Item photo renderer. Report photos may be `/uploads/*` files, bundled demo
 * SVGs or inline `data:` URIs (serverless fallback), so it uses `next/image`
 * (lazy loading, async decoding, intrinsic size to avoid layout shift) with
 * optimisation disabled globally in `next.config.ts`. Size it with classes.
 */
export function ItemImage({
  width = 640,
  height = 480,
  sizes = "(max-width: 768px) 100vw, 33vw",
  alt,
  ...props
}: ItemImageProps): React.ReactElement {
  return <Image width={width} height={height} sizes={sizes} alt={alt} {...props} />;
}
