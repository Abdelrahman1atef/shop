/**
 * The one letter an avatar shows for a name, in the script the interface is using.
 *
 * The identity card used to print the hardcoded Latin "SA" and "NS" inside the Arabic
 * interface. A name in Arabic gets its first Arabic letter, a name in Latin its first
 * Latin letter, and a name in neither gets no letter at all, so the card shows a neutral
 * avatar rather than an invented initial.
 */
const ARABIC = /[\u0621-\u064A]/;
const LATIN = /[A-Za-z]/;

export function firstLetterInScript(name: string): string | null {
  for (const letter of name.trim()) {
    if (ARABIC.test(letter) || LATIN.test(letter)) return letter.toUpperCase();
  }
  return null;
}
