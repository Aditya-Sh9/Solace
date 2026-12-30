import { z } from 'zod'

// Fields that more than one route accepts.

/** Spaces alone are not a name: the greeting would have nobody in it. */
export const nameField = z.string().trim().min(1).max(100)

/** Chips someone tapped. The longest real one is 24 characters; the cap keeps anything else out of the database. */
export const chipList = (max: number) => z.array(z.string().max(60)).max(max)
