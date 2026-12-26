/**
 * Shared profanity word list for client and server-side filtering.
 * Used by both Solo.tsx client-side filter and server profanity.js.
 */
export const BAD_WORDS = [
  "fuck",
  "shit",
  "damn",
  "bitch",
  "asshole",
  "bastard",
  "crap",
  "piss",
  "dick",
  "cock",
  "pussy",
  "fag",
  "faggot",
  "nigger",
  "nigga",
  "retard",
  "whore",
  "slut",
  "cunt",
  "motherfucker",
  "fucker",
  "dipshit",
  "dumbass",
  "jackass",
] as const;

/**
 * Escapes special regex characters in a string for safe use in RegExp.
 */
export function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Filters profanity from text by replacing bad words with asterisks.
 * Uses word boundary matching to avoid partial word matches.
 *
 * @param text - The text to filter
 * @param customWords - Optional additional words to filter (merged with BAD_WORDS)
 * @returns Filtered text with bad words replaced by asterisks
 */
export function filterProfanity(
  text: string,
  customWords: string[] = [],
): string {
  if (!text) return text;

  const wordsToFilter = [...BAD_WORDS, ...customWords];
  let filtered = text;

  wordsToFilter.forEach((word) => {
    filtered = replaceWholeWord(filtered, word);
  });

  return filtered;
}

/** Word characters for `\b`, as a non-unicode RegExp sees them. */
function isWordChar(ch: string | undefined): boolean {
  return ch !== undefined && /^[A-Za-z0-9_]$/.test(ch);
}

/**
 * Case folding used by a case-insensitive RegExp without the `u` flag: upper
 * case, except that a non-ASCII character never folds to ASCII.
 */
function foldCase(ch: string): string {
  const upper = ch.toUpperCase();
  if (upper.length !== 1) return ch;
  if (ch.charCodeAt(0) >= 128 && upper.charCodeAt(0) < 128) return ch;
  return upper;
}

/**
 * Replace every case-insensitive whole-word occurrence of `word` with
 * asterisks, scanning left to right. A match must start and end on a word
 * boundary, so "hell" does not match inside "hello". Equivalent to replacing
 * `\b<word>\b` with the `gi` flags, but builds no RegExp from the word.
 */
function replaceWholeWord(text: string, word: string): string {
  const n = word.length;
  if (n === 0) return text;

  const folded = word.split("").map(foldCase);
  const isBoundary = (pos: number): boolean =>
    isWordChar(text[pos - 1]) !== isWordChar(text[pos]);
  const matchesAt = (pos: number): boolean => {
    if (pos + n > text.length) return false;
    if (!isBoundary(pos) || !isBoundary(pos + n)) return false;
    for (let k = 0; k < n; k++) {
      if (foldCase(text[pos + k]) !== folded[k]) return false;
    }
    return true;
  };

  let out = "";
  let i = 0;
  while (i < text.length) {
    if (matchesAt(i)) {
      out += "*".repeat(n);
      i += n;
    } else {
      out += text[i];
      i++;
    }
  }
  return out;
}
