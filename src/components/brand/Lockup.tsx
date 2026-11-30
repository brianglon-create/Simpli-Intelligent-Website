import type { BrandProduct } from "@/lib/brand";

/** Approved outlined lockups. Height follows the previous mark size; width keeps the file's ratio. */
const sizeClass = {
  xs: "h-7",
  sm: "h-8",
  md: "h-12",
  lg: "h-16",
} as const;

const ALT: Record<BrandProduct, string> = {
  intelligent: "Simpli Intelligent",
  check: "Simpli Check",
  operate: "Simpli Operate",
  archive: "Simpli Archive",
  reach: "Simpli Reach",
};

function src(product: BrandProduct, surface: "dark" | "light") {
  return `/brand/simpli-${product}-lockup-${surface}.svg`;
}

export function Lockup({
  product = "intelligent",
  surface = "light",
  size = "md",
}: {
  product?: BrandProduct;
  surface?: "dark" | "light";
  size?: keyof typeof sizeClass;
}) {
  return (
    // Approved SVG lockups are already outlined. next/image does not optimize SVG.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src(product, surface)}
      alt={ALT[product]}
      width={1900}
      height={680}
      className={`inline-block w-auto max-w-none ${sizeClass[size]}`}
    />
  );
}
