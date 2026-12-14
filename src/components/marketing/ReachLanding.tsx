import { ProductContactLink } from "@/components/ProductContactLink";
import { Lockup } from "@/components/brand/Lockup";
import { EmailUpdatesForm } from "@/components/forms/EmailUpdatesForm";
import { Section } from "@/components/Section";
import { primaryButtonClass, secondaryButtonClass } from "@/components/classes";

const buyClass = `${primaryButtonClass} w-full justify-center sm:w-auto`;
const secondaryClass = `${secondaryButtonClass} w-full justify-center sm:w-auto`;

const badgeClass =
  "inline-flex shrink-0 items-center rounded-sm border border-reach-ink px-2.5 py-1 text-xs font-semibold uppercase tracking-[0.08em] text-reach-ink";

const PILLARS = [
  {
    title: "Reach new customers",
    status: "Our focus today",
    comingSoon: false,
    body: "Social media marketing, campaigns, graphics, photos, and video that put your business in front of people who are looking for what you do.",
  },
  {
    title: "Reach your existing customers",
    status: "Coming soon",
    comingSoon: true,
    body: "Retention, reactivation, seasonal promotions, and targeted marketing to the customers you already have. This depends on Simpli Operate, our business operations software, which is also coming soon. It is not part of Simpli Reach yet.",
  },
] as const;

const STEPS = [
  {
    title: "Tell Simpli Reach what you want to promote",
    body: "Start with a quick idea, a photo from the job, a special offer, or a video you already have.",
  },
  {
    title: "Simpli Reach creates it for you",
    body: "Simpli Reach drafts the posts, graphics, and video for your business, ready for you to look over.",
  },
  {
    title: "You review and approve",
    body: "Read it, change it, or throw it out. Once you approve it, Simpli Reach publishes to Facebook and Instagram.",
  },
] as const;

const CREATE = [
  {
    title: "Ideas",
    body: "Not sure what to post? Get ideas built around your business, your services, and the time of year.",
  },
  {
    title: "Photos",
    body: "Use the photos from your jobs and your shop in posts that are ready to review.",
  },
  {
    title: "Graphics",
    body: "Clean, simple graphics for offers, announcements, and seasonal messages.",
  },
  {
    title: "Video",
    body: "Turn video you already have into short clips for your social media pages.",
  },
] as const;

const PUBLISH_NOW = [
  {
    title: "Facebook",
    body: "Publish approved posts to your Facebook page.",
  },
  {
    title: "Instagram",
    body: "Publish approved posts to your Instagram account.",
  },
] as const;

const PUBLISH_PLANNED = [
  {
    title: "TikTok",
    body: "A planned integration. Not available yet.",
  },
  {
    title: "Google Business",
    body: "A planned integration. Not available yet.",
  },
] as const;

export function ReachLanding() {
  return (
    <>
      <section aria-labelledby="reach-hero-heading" className="relative overflow-hidden">
        <div className="mx-auto max-w-6xl px-5 pb-16 pt-16 sm:px-8 sm:pt-24">
          <Lockup product="reach" surface="light" size="lg" />
          <p className="mt-6">
            <span className={badgeClass}>Coming soon</span>
          </p>
          <h1
            id="reach-hero-heading"
            className="font-display mt-5 max-w-4xl text-4xl font-semibold leading-tight tracking-tight text-navy sm:text-5xl"
          >
            Grow Your Business. Not Your Workload.
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-muted">
            Simpli Reach is marketing and growth for small businesses. Reach new customers with
            social media posts, graphics, photos, and video, and review everything before it goes
            out.
          </p>
          <p className="mt-4 max-w-2xl text-lg leading-relaxed text-muted">
            Simpli Reach is not open for customers yet. Sign up for updates and we will write to
            you when there is a public next step.
          </p>
          <div className="mt-10 flex flex-col gap-3 sm:flex-row">
            <a href="#updates" className={buyClass}>
              Get Simpli Reach updates
            </a>
            <a href="#how-it-works" className={secondaryClass}>
              See how it works
            </a>
          </div>
          <p className="mt-4">
            <ProductContactLink product="reach" />
          </p>
        </div>
      </section>

      <Section
        id="problem"
        title="Marketing should not feel like another job."
        tone="white"
        accent="reach"
      >
        <p className="max-w-3xl text-lg leading-relaxed text-muted">
          Most small business owners know they should be marketing more. But between the work, the
          customers, and the paperwork, there is no room left to write captions, design graphics,
          or figure out what to say. Simpli Reach is built to take that weight off you, so your
          marketing keeps moving while you run your business.
        </p>
      </Section>

      <Section
        id="two-ways"
        title="Two ways Simpli Reach helps you grow"
        eyebrow="Simpli Reach"
        accent="reach"
      >
        <ul className="grid gap-4 lg:grid-cols-2">
          {PILLARS.map((pillar, index) => (
            <li
              key={pillar.title}
              className={`border p-6 ${pillar.comingSoon ? "border-dashed border-reach-ink bg-white" : "border-border bg-white"}`}
            >
              <div className="flex items-start justify-between gap-3">
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-reach-ink">
                  {index + 1}
                </p>
                {pillar.comingSoon ? (
                  <span className={badgeClass}>{pillar.status}</span>
                ) : (
                  <span className="shrink-0 rounded-sm bg-blue-soft px-2.5 py-1 text-xs font-semibold uppercase tracking-[0.08em] text-navy-mid">
                    {pillar.status}
                  </span>
                )}
              </div>
              <h3 className="font-display mt-3 text-xl font-semibold text-navy">{pillar.title}</h3>
              <p className="mt-3 text-base leading-relaxed text-muted">{pillar.body}</p>
            </li>
          ))}
        </ul>
      </Section>

      <Section
        id="how-it-works"
        title="How it works"
        eyebrow="Simpli Reach"
        tone="white"
        accent="reach"
      >
        <ol className="grid gap-4 lg:grid-cols-3">
          {STEPS.map((step, index) => (
            <li key={step.title} className="border border-border bg-neutral p-6">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-reach-ink">
                Step {index + 1}
              </p>
              <h3 className="font-display mt-3 text-xl font-semibold text-navy">{step.title}</h3>
              <p className="mt-3 text-base leading-relaxed text-muted">{step.body}</p>
            </li>
          ))}
        </ol>
      </Section>

      <Section id="create" title="What you can create" eyebrow="Four ways to make content" accent="reach">
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {CREATE.map((item) => (
            <li key={item.title} className="border border-border bg-white p-6">
              <h3 className="font-display text-lg font-semibold text-navy">{item.title}</h3>
              <p className="mt-3 text-base leading-relaxed text-muted">{item.body}</p>
            </li>
          ))}
        </ul>
      </Section>

      <Section id="approval" title="You approve everything before it goes out." tone="white" accent="reach">
        <p className="max-w-3xl text-lg leading-relaxed text-muted">
          Simpli Reach never publishes on its own. You see every post, graphic, and video first,
          and nothing goes to your pages until you say yes. Your business, your name, your call.
        </p>
      </Section>

      <Section id="publish" title="Publish where your customers already are" eyebrow="Social media" accent="reach">
        <ul className="grid gap-4 sm:grid-cols-2">
          {PUBLISH_NOW.map((item) => (
            <li key={item.title} className="border border-border bg-white p-6">
              <h3 className="font-display text-lg font-semibold text-navy">{item.title}</h3>
              <p className="mt-3 text-base leading-relaxed text-muted">{item.body}</p>
            </li>
          ))}
        </ul>
        <h3 className="font-display mt-10 text-lg font-semibold text-navy">Planned integrations</h3>
        <ul className="mt-4 grid gap-4 sm:grid-cols-2">
          {PUBLISH_PLANNED.map((item) => (
            <li key={item.title} className="border border-dashed border-border bg-white p-6">
              <div className="flex items-start justify-between gap-3">
                <h4 className="font-display text-lg font-semibold text-navy">{item.title}</h4>
                <span className={badgeClass}>Coming soon</span>
              </div>
              <p className="mt-3 text-base leading-relaxed text-muted">{item.body}</p>
            </li>
          ))}
        </ul>
      </Section>

      <Section id="small-business" title="Built for small business" tone="white" accent="reach">
        <p className="max-w-3xl text-lg leading-relaxed text-muted">
          Whether you inspect homes, fix pipes, wire panels, cut hair, cook dinner, or run a shop on
          Main Street, Simpli Reach is a practical tool that helps you show up consistently for your
          customers without hiring a marketing team.
        </p>
        <p className="font-display mt-6 text-xl font-semibold text-navy">
          Built by small business, for small business.
        </p>
      </Section>

      <Section id="updates" title="Get Simpli Reach updates" accent="reach">
        <p className="mb-8 max-w-xl text-base leading-relaxed text-muted">
          News about Simpli Reach. This signup does not buy the product.
        </p>
        <EmailUpdatesForm
          page="/reach"
          product="reach"
          submitLabel="Send me Simpli Reach updates"
        />
        <p className="mt-6">
          <ProductContactLink product="reach" />
        </p>
      </Section>
    </>
  );
}
