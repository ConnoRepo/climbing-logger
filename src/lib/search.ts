/** Lowercase, without spaces or punctuation (iOS types curly quotes), so "pullups" finds "Pull-Ups". */
function normalize(text: string) {
  return text.toLowerCase().replace(/[\s!-/:-@[-`{-~‘’“”]/g, "");
}

/** Whether every word searched for is somewhere in the text, so "pull str" finds "Strength Pull-Ups". */
export function matchesSearch(text: string, query: string) {
  const target = normalize(text);
  return query
    .split(/\s+/)
    .map(normalize)
    .every((word) => target.includes(word));
}
