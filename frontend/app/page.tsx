// Intentional deviations from design-reference/screens-landing.jsx (2026-10-01):
// - The "A quiet companion" dot+eyebrow above the hero is replaced by a
//   handwritten margin note (HeroText) — the pill read as a generic AI template.
// - Hero CTAs carry distinct intents: start (/signup) and learn (#how-it-works).
//   The reference's two `onEnter` buttons both opened the app, and the nav
//   already offered the same action — three buttons, one destination.
import Link from 'next/link';
import type { ReactNode } from 'react';
import {
  FloatingBackground,
  InkCard,
  Icon,
  HandDrawnUnderline,
  IllustrationCup,
  IllustrationLeaves,
  IllustrationPlant,
} from '@/src/components/ui';
import ScrollReveal from '@/src/components/animations/ScrollReveal';
import FeatureMoodPicker from './_components/FeatureMoodPicker';
import { FeatureJournal, FeatureWellness } from './_components/FeatureVisuals';
import HeroText from './_components/HeroText';
import HeroVisual from './_components/HeroVisual';
import FinalCTA from './_components/FinalCTA';
import GetsToKnowYou from './_components/GetsToKnowYou';
import HowItWorks from './_components/HowItWorks';
import HumanQuote from './_components/HumanQuote';
import JournalMoment from './_components/JournalMoment';
import LandingFooter from './_components/LandingFooter';
import LandingNav from './_components/LandingNav';

// ─── Belief card ──────────────────────────────────────────────────────────────

interface BeliefCardProps {
  illo: ReactNode;
  title: string;
  body: string;
  tilt?: number;
}

function BeliefCard({ illo, title, body, tilt = 0 }: BeliefCardProps) {
  // data-reveal sits on a plain wrapper — the InkCard root owns tilt + hover transforms
  return (
    <div data-reveal>
      <InkCard hand handIntensity={2.2} tilt={tilt} hoverable style={{ padding: 26, minHeight: 220 }}>
        <div style={{ marginBottom: 14 }}>{illo}</div>
        <h3 className="serif" style={{ fontSize: 22, fontWeight: 500, marginBottom: 8, lineHeight: 1.2 }}>
          {title}
        </h3>
        <p style={{ color: 'var(--ink-soft)', fontSize: 15, lineHeight: 1.55 }}>{body}</p>
      </InkCard>
    </div>
  );
}

// ─── Feature row ──────────────────────────────────────────────────────────────

interface FeatureRowProps {
  eyebrow: string;
  title: string;
  body: string;
  visual: ReactNode;
  reverse?: boolean;
  tilt?: number;
}

function FeatureRow({ eyebrow, title, body, visual, reverse = false, tilt = 0 }: FeatureRowProps) {
  return (
    <div data-reveal className="feature-row" style={{
      padding: '40px 0',
      direction: reverse ? 'rtl' : 'ltr',
    }}>
      <div style={{ direction: 'ltr' }}>
        <div className="eyebrow" style={{ marginBottom: 10 }}>{eyebrow}</div>
        <h2 className="serif" style={{ fontSize: 34, fontWeight: 500, lineHeight: 1.12, marginBottom: 14, letterSpacing: '-0.01em' }}>
          {title}
        </h2>
        <p style={{ color: 'var(--ink-soft)', fontSize: 16, lineHeight: 1.6, maxWidth: 460 }}>{body}</p>
      </div>
      <div style={{ direction: 'ltr', position: 'relative' }}>
        <div style={{ transform: `rotate(${tilt}deg)`, transition: 'transform 360ms cubic-bezier(.34,1.4,.64,1)' }}>
          {visual}
        </div>
      </div>
    </div>
  );
}

// ─── Never item ───────────────────────────────────────────────────────────────

function Never({ text }: { text: string }) {
  return (
    <li data-reveal style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
      <svg
        width="20" height="20" viewBox="0 0 24 24"
        fill="none" stroke="var(--accent)" strokeWidth={1.7} strokeLinecap="round"
        style={{ flex: '0 0 auto', marginTop: 2 }}
      >
        <circle cx="12" cy="12" r="9" />
        <path data-draw d="M6 17 18 7" />
      </svg>
      <span style={{ fontSize: 16, color: 'var(--ink)' }}>{text}</span>
    </li>
  );
}


// ─── Page ─────────────────────────────────────────────────────────────────────

export default function Page() {
  return (
    <div style={{ position: 'relative', minHeight: '100vh', background: 'var(--bg)', color: 'var(--ink)' }}>
      <LandingNav />
      <FloatingBackground density="minimal" />

      {/* ─── Hero ──────────────────────────────────────────── */}
      <section className="landing-section" style={{ padding: '40px 40px 80px', maxWidth: 1180, margin: '0 auto', position: 'relative' }}>
        <div className="hero-grid">
          <div>
            <HeroText />

            <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
              <Link href="/signup" className="ink-btn ink-btn--primary">
                Begin a quiet practice
                <Icon.ChevronRight size={14} />
              </Link>
              <a href="#how-it-works" className="ink-btn ink-btn--ghost">
                See how it works
                <Icon.ChevronDown size={14} />
              </a>
              <span className="hand" style={{ fontSize: 17, color: 'var(--ink-muted)', marginLeft: 6 }}>
                free · no streaks · no shame
              </span>
            </div>
            <p className="hero-promise">
              <Icon.Lock size={16} />
              <span>
                <strong>No AI company sees what you share.</strong> Your patterns are found on our own servers.{' '}
                <Link href="/privacy">How that works</Link>
              </span>
            </p>
          </div>

          <HeroVisual />
        </div>
      </section>

      {/* Everything below the hero reveals on scroll — hero keeps its Framer entrance */}
      <ScrollReveal>
      <HowItWorks />

      <GetsToKnowYou />

      <JournalMoment />

      <HumanQuote />

      {/* ─── Belief strip ──────────────────────────────────── */}
      <section className="landing-section" style={{ padding: '0 40px 72px', maxWidth: 1080, margin: '0 auto' }}>
        <div data-reveal style={{ display: 'flex', alignItems: 'baseline', gap: 14, marginBottom: 22 }}>
          <h2 className="serif italic" style={{ fontSize: 30, fontWeight: 400 }}>
            What Solace believes
          </h2>
          <HandDrawnUnderline width={120} />
        </div>
        <div className="belief-grid">
          <BeliefCard
            tilt={-0.9}
            illo={<IllustrationCup size={56} />}
            title="Soft is not slow"
            body="Rest is not the opposite of progress. A few minutes of honesty with yourself counts."
          />
          <BeliefCard
            tilt={0.7}
            illo={<IllustrationLeaves size={56} />}
            title="Patterns, not pressure"
            body="We surface gentle observations — sleep, mood, sunlight — never numbers to chase."
          />
          <BeliefCard
            tilt={-0.5}
            illo={<IllustrationPlant size={56} />}
            title="Yours alone"
            body="Your journal is encrypted on your device. We literally cannot read it, and we don't want to."
          />
        </div>
      </section>

      {/* ─── Feature walk-through ──────────────────────────── */}
      <section className="landing-section" style={{ padding: '0 40px 72px', maxWidth: 1180, margin: '0 auto' }}>
        <FeatureRow
          eyebrow="Daily check-in"
          title="A tiny moment, once a day, if you want to."
          body="Six faces. A few sticky-note symptoms. Three sliders for water, sleep, sunlight. Done in under a minute — or skipped without guilt."
          visual={<FeatureMoodPicker />}
          tilt={-0.6}
        />
        <FeatureRow
          eyebrow="Your journal"
          title="A notebook that feels like one."
          body="Cream paper, faint rules, margin doodles. Edits leave a soft ink scribble. Deletes crumple like a page. Encrypted end-to-end."
          visual={<FeatureJournal />}
          reverse
          tilt={0.5}
        />
        <FeatureRow
          eyebrow="Your rhythm"
          title="A friend who's done this before."
          body="Plain-language guidance through the menstrual, follicular, ovulatory, and luteal phases. Foods, energy, kindness — no clinical diagrams."
          visual={<FeatureWellness />}
          tilt={-0.4}
        />
      </section>

      {/* ─── Quote ─────────────────────────────────────────── */}
      <section data-reveal className="landing-section" style={{ padding: '0 40px 72px', maxWidth: 880, margin: '0 auto', textAlign: 'center' }}>
        <InkCard hand handIntensity={2.4} className="landing-quote" style={{ padding: '48px 56px', background: 'color-mix(in oklab, var(--accent-wash) 60%, var(--surface))' }}>
          <div style={{ fontSize: 48, lineHeight: 0.6, color: 'var(--accent)', marginBottom: 8 }} className="serif italic">&quot;</div>
          <p className="serif italic" style={{ fontSize: 26, lineHeight: 1.35, fontWeight: 400, color: 'var(--ink)', marginBottom: 18 }}>
            For the first time, a wellness app that doesn&apos;t feel like a coach
            shouting from across the room.
          </p>
          <div className="hand" style={{ fontSize: 20, color: 'var(--ink-muted)' }}>
            — early reader, somewhere quiet
          </div>
        </InkCard>
      </section>

      {/* ─── Privacy ───────────────────────────────────────── */}
      <section className="landing-section" style={{ padding: '0 40px 72px', maxWidth: 1080, margin: '0 auto' }}>
        <div className="privacy-grid">
          <div data-reveal>
          <InkCard hand handIntensity={2.2} variant="paper" style={{ padding: 36 }}>
            <Icon.Lock size={22} />
            <div className="eyebrow" style={{ marginTop: 12, marginBottom: 6 }}>A small promise</div>
            <h3 className="serif" style={{ fontSize: 26, fontWeight: 500, lineHeight: 1.15, marginBottom: 12 }}>
              No AI company sees what you share.
            </h3>
            <p style={{ color: 'var(--ink-soft)', fontSize: 15, lineHeight: 1.6 }}>
              Solace finds your patterns on its own servers. Google&apos;s Gemini helps
              us with wording, but all it ever writes is sentences with blanks in them.
              We fill in your part, and it never finds out. Your journal goes
              further: it&apos;s encrypted on your device, so even we can&apos;t read
              it. <Link href="/privacy" style={{ color: 'var(--accent)' }}>What goes where</Link>
            </p>
          </InkCard>
          </div>
          <div>
            <h3 data-reveal className="serif italic" style={{ fontSize: 32, fontWeight: 400, marginBottom: 18, lineHeight: 1.15 }}>
              The things we will never do.
            </h3>
            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 14 }}>
              <Never text="Sell or share your data with advertisers." />
              <Never text="Send streak-shaming notifications." />
              <Never text="Make your wellbeing about productivity." />
              <Never text="Make you feel bad for skipping a day." />
            </ul>
          </div>
        </div>
      </section>

      <FinalCTA />
      </ScrollReveal>

      <LandingFooter />
    </div>
  );
}
