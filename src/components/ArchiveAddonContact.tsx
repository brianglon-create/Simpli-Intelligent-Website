export const ARCHIVE_ADDON_CONTACT =
  "Already a Simpli Check customer? Contact us to add Simpli Archive";

export function ArchiveAddonContact({ className }: { className?: string }) {
  return (
    <a href="/contact?product=archive" className={className}>
      {ARCHIVE_ADDON_CONTACT}
    </a>
  );
}
