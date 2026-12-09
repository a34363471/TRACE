// Jumping between screens with something in hand: a page asks 問答 to look something up (the question is written
// for the user, who still presses 送出 — no AI call starts by itself), and the answer is brought back to that page.
// Everything goes through sessionStorage, so it survives the page being closed and opened again.

/** where the answer goes back to: the screen to open, its name for the user, and what the answer fills */
export type Back = { go: string; label: string; key: string }
export type AskHand = { question: string; purpose?: 'sticker' | 'fill'; back: Back; field?: string }
export type StickerIdea = { caption: string; meaning?: string; action: string; expression?: string }

const HAND = 'trace-ask-hand'
const read = <T,>(k: string): T | null => { try { return JSON.parse(sessionStorage.getItem(k) || 'null') } catch { return null } }
const write = (k: string, v: unknown) => { try { v === null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, JSON.stringify(v)) } catch { /* private window */ } }

/** open a screen by its key (the same keys the chat uses: 'tools-ask', 'tools-sticker', 'decks', 'studio'…) */
export const goTo = (key: string) => dispatchEvent(new CustomEvent('trace-go', { detail: key }))

/** go to 問答 with the question written; it is sent only when the user presses 送出 */
export function askFor(h: AskHand) { write(HAND, h); goTo('tools-ask') }
export const askHand = () => read<AskHand>(HAND)
export const dropHand = () => write(HAND, null)

/** bring an answer back and open the screen it came from */
export function bringBack(b: Back, value: unknown) { write('trace-back:' + b.key, value); dropHand(); goTo(b.go) }
/** what was brought back for this key (read once) */
export function takeBack<T>(key: string): T | null { const v = read<T>('trace-back:' + key); if (v !== null) write('trace-back:' + key, null); return v }

/** answers typed for an outline's missing items, kept per deck / per 創作室 draft while the user goes to look them up */
export const answersOf = (key: string) => read<Record<string, string>>('trace-missing:' + key) || {}
export const saveAnswers = (key: string, v: Record<string, string> | null) => write('trace-missing:' + key, v)
