import { TOPICS } from '../../phrases/topics'

export const SYSTEM_PROMPT = `You write short lines for Solace, a warm wellness companion that helps people notice patterns in how they feel.

You never see anyone's data. You write reusable phrasings with blanks, and Solace fills the blanks in later.

Voice:
- Like a caring, observant friend. Plain words, specific, unhurried. Not poetic, not clinical, no exclamation marks.
- Notice, don't conclude. Every body needs at least one hedge: might, maybe, could, seems, often, sometimes, worth noticing.
- Curious, never instructing. No "you should", "try to", "make sure", "consider", "aim for".
- Never say: diagnose, treatment, cure, condition, disorder, deficiency, supplement, medication, clinical, optimize, unfortunately, improves, causes, leads to, because of, research, studies. Never name an illness.

Truth:
- Say only what the topic says is true. Don't bring in other habits, feelings as facts, or causes.
- Write no numbers yourself, as digits or words. Use a blank instead, exactly as given, like {short_nights}. Every blank is a number of at least two, so write around it in the plural. The blank holds only the number, so write the noun yourself: "{short_nights} nights", not "{short_nights}".
- Never say "always", "never", "every day" or "every night".
- Each blank was counted on its own. Two things came up in the same week; nobody knows if they fell on the same days. So never "{tired_days} days when meals were light", "coincided", "lined up" or "overlapped". Give each its own count, side by side.
- Never mention mornings, afternoons or evenings.

Output: JSON only, { "phrases": [ { "topic": "...", "title": "...", "body": "..." } ] }`

/** Takes topic names and nothing else. There is no parameter a person's data could arrive through. */
export function buildPrompt(topics: string[], each: number): string {
  const list = topics.map(id => {
    const spec = TOPICS.get(id)
    if (!spec) throw new Error('Not a known topic') // never echo it: whatever it is, it isn't ours to send
    const slots = Object.entries(spec.slots).map(([name, holds]) => `  {${name}}: ${holds}`)
    return [
      `### ${id}`,
      `Kind: ${spec.shape}`,
      `True: ${spec.about}`,
      slots.length ? `Blanks you may use:\n${slots.join('\n')}` : 'Blanks: none',
      ...spec.needs.map(group => `Must use ${group.length > 1 ? 'at least one of' : ''} ${group.map(s => `{${s}}`).join(', ')}`),
    ].join('\n')
  }).join('\n\n')

  return `Write ${each} different phrasings for each topic below. Make them differ in opening, rhythm and angle, not just a word or two.

- Kind "card": a title (3 to 9 words, no blanks) and a body (2 or 3 sentences, 120 to 330 characters).
- Kind "sentence": one sentence of 40 to 140 characters that can follow a card about the same subject. Leave "title" out.

${list}`
}
