import type { Phrase } from './check'

// Written by hand and shipped with the app: what people see until Gemini has filled the library, and
// whenever the library can't be read. Held to the same check as Gemini's lines (__tests__/check.test.ts).
export const STARTER: Record<string, Phrase[]> = {
  IRON: [
    { title: 'Something worth keeping an eye on.',
      body:  "Tiredness came up on {tired_days} of your last {days} check-ins, and foods that carry iron were missing on {low_iron_days} of the days you logged food. Those two can be quietly connected. It might be worth noticing whether they keep turning up together." },
    { title: 'Running a little low, maybe.',
      body:  "You've felt worn out on {tired_days} days lately. Greens, beans, fish and red meat have been scarce in the same stretch. Maybe that's a coincidence, and maybe it's a thread worth following." },
  ],
  VITAMIN_D: [
    { title: 'A pattern around daylight.',
      body:  "Your mood sat low on {low_mood_days} of your last {days} check-ins, and {indoor_days} of the same {days} had hardly any daylight. The two often travel together. You're not imagining it if the indoor days feel heavier." },
    { title: 'The indoor days might be the heavier ones.',
      body:  "There were {indoor_days} days with barely any sun this week, and {low_mood_days} where your mood was low. Light is easy to underestimate. It could be part of this." },
  ],
  MAGNESIUM: [
    { title: 'Sleep and stress seem to be pulling at each other.',
      body:  "You had {short_nights} nights under six hours and {stress_days} high-stress days in the same week, with some tension in between. Each one can make the other harder to settle. That might be part of why it feels like a lot." },
    { title: 'A week that sounds hard to switch off from.',
      body:  "Stress ran high on {stress_days} days, and {short_nights} nights were short. Feeling on edge often sits right between those two. Something to hold gently, not a conclusion." },
  ],
  B12: [
    { title: 'Something to keep in mind when you eat mostly plants.',
      body:  "Brain fog showed up on {foggy_days} of your last {days} check-ins, with tiredness on {tired_days}. B12 is harder to get from plants alone, and it can sometimes be part of that foggy feeling. Worth keeping an eye on." },
    { title: 'That foggy feeling has been around.',
      body:  "You logged brain fog on {foggy_days} days and tiredness on {tired_days}. There are plenty of reasons that can happen. When meals are mostly plants, B12 might be one worth being curious about." },
  ],
  VITAMIN_C: [
    { title: 'Low energy, and light on fruit and vegetables.',
      body:  "Energy was low on {low_energy_days} of your last {days} check-ins, and {low_fruit_days} of the days you logged food had no fruit or vegetables. They often move together. Not always, but it's worth noticing." },
    { title: 'Not much colour on the plate lately.',
      body:  "There were {low_fruit_days} days without fruit or vegetables this week, and {low_energy_days} days where your energy was low. Maybe those have something to do with each other." },
  ],
  SLEEP_DEBT: [
    { title: 'Sleep has been a bit short lately.',
      body:  "You slept under six hours on {short_nights} of the {sleep_days} nights you logged, and averaged about {avg_sleep}. Small gaps can add up quietly. If your days have felt heavier, this might be part of it." },
    { title: 'Your nights have been cut a little short.',
      body:  "The average night came to about {avg_sleep} hours, with {short_nights} of them under six. That kind of tired doesn't seem to announce itself. It could be sitting underneath other things." },
  ],
  DEHYDRATION: [
    { title: 'Water has been on the lower side.',
      body:  "On {dry_days} of the {water_days} days you logged, there wasn't much water. It's an easy thing to miss, and it can sometimes show up as fog or a flat sort of day. Might be worth watching for." },
    { title: 'A quiet one: not much water lately.',
      body:  "You had {dry_days} days with very little water this week. Nothing dramatic. But if things have felt a bit foggy, maybe this is a small part of why." },
  ],
  SEDENTARY: [
    { title: 'Not much time outside this week.',
      body:  "Of the {sun_days} days you logged daylight, {indoor_days} had hardly any. Being outside, even briefly, often changes how a day feels. Worth noticing whether the days you get out feel any different." },
    { title: 'Mostly an indoors kind of week.',
      body:  "There were {indoor_days} days with almost no daylight. Some weeks are just like that. If this one felt flat, that might be a small piece of it." },
  ],
  SUSTAINED_STRESS: [
    { title: 'Stress has been high for a while.',
      body:  "Stress ran high on {stress_days} of the {stress_logged} days you logged. That's a lot to carry in one stretch. The body often notices even while the mind is pushing through." },
    { title: "It's been a heavy stretch.",
      body:  "You marked {stress_days} high-stress days this week. If you've been feeling stretched thin, you're not imagining it. It might be worth wondering what's sitting underneath." },
  ],
  'SLEEP_DEBT+SUSTAINED_STRESS': [
    { title: 'Short nights, heavy days.',
      body:  "Sleep was under six hours on {short_nights} nights, and stress ran high on {stress_days} days. It's hard to say which came first. They often feed each other, so maybe these belong to the same story." },
  ],
  'SLEEP_DEBT+DEHYDRATION': [
    { title: 'Two quiet things at once.',
      body:  "There were {short_nights} nights under six hours and {dry_days} days with very little water this week. Either one can leave a day feeling foggy. Together, they might explain a bit more." },
  ],
  'PATTERN:sleep_hours:mood':        [{ title: null, body: 'For you, a longer sleep often comes before a steadier mood the next day.' }],
  'PATTERN:sleep_hours:energy':      [{ title: null, body: 'Your energy also tends to be better the day after a longer sleep.' }],
  'PATTERN:water_glasses:mood':      [{ title: null, body: 'Looking back, your mood tends to be a little better after days with more water.' }],
  'PATTERN:water_glasses:energy':    [{ title: null, body: 'Looking back, your energy tends to be steadier after days with more water.' }],
  'PATTERN:sunlight_minutes:mood':   [{ title: null, body: 'In your own history, more time outdoors often comes before a brighter mood.' }],
  'PATTERN:sunlight_minutes:energy': [{ title: null, body: 'In your own history, more time outdoors often comes before a day with more energy.' }],
  'PATTERN:food_group_count:mood':   [{ title: null, body: 'Your mood also tends to be a little better after days with more variety in what you eat.' }],
  'PATTERN:food_group_count:energy': [{ title: null, body: 'Your energy also tends to be better after days with more variety in what you eat.' }],
  'PATTERN:stress_level:mood':       [{ title: null, body: 'For you, a high-stress day often comes before a lower mood.' }],
  'PATTERN:stress_level:energy':     [{ title: null, body: 'For you, a high-stress day often comes before a day with less energy.' }],
  'TREND:SLEEP:up':      [{ title: null, body: 'It does seem to be easing: about {now} hours a night, up from {before} the week before.' }],
  'TREND:SLEEP:down':    [{ title: null, body: 'That seems to be a change, too: about {now} hours a night, down from {before} the week before.' }],
  'TREND:WATER:up':      [{ title: null, body: 'It seems to be picking up, though: around {now} glasses a day, from {before} the week before.' }],
  'TREND:WATER:down':    [{ title: null, body: 'That seems to be a dip from the week before, from around {before} glasses a day to {now}.' }],
  'TREND:DAYLIGHT:up':   [{ title: null, body: 'You seem to be getting out a bit more, though: around {now} minutes a day, from {before} the week before.' }],
  'TREND:DAYLIGHT:down': [{ title: null, body: 'That seems to be less daylight than the week before, from around {before} minutes a day to {now}.' }],
  'TREND:STRESS:up':     [{ title: null, body: 'It seems to have crept up since the week before.' }],
  'TREND:STRESS:down':   [{ title: null, body: 'It does seem a little lighter than the week before.' }],
}
