// "What goes where": the plain-language version of what the code does with someone's data. Keep it true.
// If a data path changes (a new service, a new field sent to Gemini), this page changes with it.
// No design-reference mock: the journal's paper sheet, set for reading. See MISSING_REFERENCES.md.
import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import Link from 'next/link'
import { InkCard } from '@/src/components/ui'
import LandingFooter from '../_components/LandingFooter'

export const metadata: Metadata = {
  title: 'What goes where — Solace',
  description: 'No AI company sees what you share. What Solace keeps, who else is involved, and what nobody can read.',
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="serif privacy-heading">{title}</h2>
      {children}
    </section>
  )
}

export default function PrivacyPage() {
  return (
    <>
      <main className="privacy-page">
        <Link href="/" className="privacy-back">← Back to Solace</Link>
        <h1 className="serif italic privacy-title">What goes where.</h1>
        <p className="privacy-intro">You&rsquo;re trusting Solace with how you feel. No AI company sees what you share. This is what
          happens to it instead.</p>

        <InkCard hand handIntensity={2.4} variant="paper" style={{ padding: '34px 36px' }}>
          <div className="privacy-body">
            <Part title="Your journal">
              <p>
                Pages are locked on your device before they&rsquo;re sent. We store them, but we can&rsquo;t read
                them, and no AI ever sees them. The key comes from your password or journal passphrase, so if you
                forget it, we can&rsquo;t open the pages for you. If you speak instead of typing, your browser turns
                the speech into text on your own device.
              </p>
            </Part>
            <Part title="Your check-ins">
              <p>
                Mood, sleep, food, symptoms, notes and, if you use it, your cycle are stored with your account. They
                aren&rsquo;t locked the way the journal is, because Solace has to read them to find patterns.
              </p>
              <p>
                Our own pattern service gets the dates and numbers from your check-ins, without your name or email.
                Notes and cycle details aren&rsquo;t part of that.
              </p>
            </Part>
            <Part title="Google Gemini never sees you">
              <p>
                Gemini helps us with wording. Every so often we ask it for new ways to say things like &ldquo;sleep
                has been short&rdquo;, and it sends back sentences with blanks:
              </p>
              <p className="hand privacy-example">
                &ldquo;You slept under six hours on {'{short_nights}'} of the {'{sleep_days}'} nights you logged&hellip;&rdquo;
              </p>
              <p>
                When you refresh your insights, our own server picks a sentence and fills in your part. Nothing is
                sent to Gemini then, and what we ask it for is the same whoever uses Solace.
              </p>
              <p>
                It wasn&rsquo;t always this way. Before this changed in December 2026, refreshing insights sent Gemini
                short summaries of recent check-ins, with diet and activity level but no names, emails, notes or
                journal pages.
              </p>
            </Part>
            <Part title="Who else is involved">
              <p>
                Supabase stores the data and handles sign-in. Vercel and Render run the site. If you sign in with
                Google, Google knows that you did. There are no ads or outside trackers, and we don&rsquo;t sell
                anything about you.
              </p>
            </Part>
            <Part title="What isn’t here yet">
              <p>
                There&rsquo;s no button yet to download your data or delete your account. Removing a journal page
                takes it out of your journal, but its locked copy stays in our storage for now.
              </p>
            </Part>
            <Part title="What Solace isn’t">
              <p>Solace notices patterns. It isn&rsquo;t a doctor, and nothing here is medical advice.</p>
            </Part>
          </div>
        </InkCard>
      </main>
      <LandingFooter />
    </>
  )
}
