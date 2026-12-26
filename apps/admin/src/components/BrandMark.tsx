import mark from './logo-mark.png';

/** The symbol from the Sanchalana logo, matching the mobile app. */
export function BrandMark({ size = 32 }: { size?: number }) {
  // eslint-disable-next-line @next/next/no-img-element -- a small static file, nothing to optimize
  return <img src={mark.src} alt="" width={size} height={size} className="shrink-0 bg-white" style={{ borderRadius: size * 0.2 }} />;
}
