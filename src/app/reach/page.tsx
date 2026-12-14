import { ReachLanding } from "@/components/marketing/ReachLanding";
import { SiteFrame } from "@/components/SiteFrame";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: "Simpli Reach | Grow Your Business. Not Your Workload.",
  description:
    "Simpli Reach is coming soon: marketing and growth for small businesses. Create social media posts, graphics, photos, and video, approve everything, and publish to Facebook and Instagram. Get updates.",
  path: "/reach",
});

export default function ReachPage() {
  return (
    <SiteFrame>
      <ReachLanding />
    </SiteFrame>
  );
}
