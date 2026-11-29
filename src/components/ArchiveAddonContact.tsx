import Link from "next/link";

export const ARCHIVE_ADDON_CONTACT =
  "Already a Simpli Check customer? Contact us to add Simpli Archive";

export function ArchiveAddonContact({ className }: { className?: string }) {
  return (
    <Link href="/#contact" className={className}>
      {ARCHIVE_ADDON_CONTACT}
    </Link>
  );
}
