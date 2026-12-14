// The logo is a plain image file. Replace public/logo.svg (or change LOGO_SRC) to use any image.
export const LOGO_SRC = "/logo.svg";

export default function Logo({ size = 34, className }: { size?: number; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img className={className} src={LOGO_SRC} alt="" width={size} height={size} style={{ objectFit: "contain" }} />
  );
}
