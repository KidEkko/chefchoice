// Display formatting for ingredient and recipe names

// Uppercases the first letter and lowercases the rest: "CHICKEN breast" → "Chicken breast". Used for ingredient names and difficulty
export function toSentenceCase(s: string): string {
  s = s.trim();
  if (s.length === 0) return s;
  return `${s[0].toUpperCase()}${s.slice(1).toLocaleLowerCase()}`;
}

/**
 * Words kept lowercase unless they start the name (or a part of it, like after "(" or "–"):
 * English articles, conjunctions and short prepositions, plus the particles in our non-English
 * recipe names ("Arroz con Gambas y Calamar", "Balchi di Pisca", "Chorba Hamra bel Frik").
 */
const SMALL_WORDS = new Set([
  "a", "an", "the", "and", "or", "nor", "but", "of", "to", "in", "on", "at", "by", "for", "from", "with", "as",
  "al", "con", "y", "di", "de", "del", "la", "le", "el", "bel", "en", "et",
]);

// Uppercases the first letter of a word part, keeping the rest as written ("BBQ", "Chick-Fil-A").
function capitalize(part: string): string {
  // Skip leading quotes/brackets so "‘saltfish’" becomes "‘Saltfish’"
  return part.replace(/^([^\p{L}\p{N}]*)(\p{L})/u, (_, lead: string, letter: string) => lead + letter.toUpperCase());
}

/**
 * Title-cases a name: trims and collapses spaces, capitalizes each word (and each part of a hyphenated
 * word, so "15-minute" → "15-Minute"), and lowercases SMALL_WORDS except at the start of the name or right
 * after an opening bracket, dash or colon. Letters after the first are left alone, so acronyms survive.
 */
export function toTitleCase(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  let startOfPart = true;
  return words
    .map((word) => {
      const bare = word.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, "").toLowerCase();
      const opensPart = /^[(\[]/.test(word);
      const result = SMALL_WORDS.has(bare) && !startOfPart && !opensPart
        ? word.toLowerCase()
        : word.split("-").map(capitalize).join("-");
      // The next word starts a new part after a dash or colon
      startOfPart = /^[–—-]$/.test(word) || /:$/.test(word);
      return result;
    })
    .join(" ");
}
