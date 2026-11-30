import { SITE } from "@/lib/site";

export const ARCHIVE_ADDON_CONTACT =
  "Already a Simpli Check customer? Contact us to add Simpli Archive";

export function ArchiveAddonContact({ className }: { className?: string }) {
  return (
    <a href={`mailto:${SITE.contactEmail}`} className={className}>
      {ARCHIVE_ADDON_CONTACT}
    </a>
  );
}
