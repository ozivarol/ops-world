/** Case-insensitive and forgiving about Turkish letters: "odeme" finds "Ödeme". */
function normalize(text: string): string {
  return text.toLocaleLowerCase("tr").replaceAll("ı", "i").normalize("NFD").replace(/\p{Diacritic}/gu, "");
}

/** True when every word of `query` appears in `text`. An empty query matches everything. */
export function matchesSearch(text: string, query: string): boolean {
  const haystack = normalize(text);
  return normalize(query).split(/\s+/).every((word) => haystack.includes(word));
}
