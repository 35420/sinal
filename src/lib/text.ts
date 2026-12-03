/** Minúsculas e sem acento: "Pressão" e "pressao" viram a mesma coisa. */
export function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim()
}

/** true se todas as palavras da busca aparecem no texto, em qualquer ordem. */
export function matchesSearch(text: string, query: string): boolean {
  const words = normalize(query).split(/\s+/).filter(Boolean)
  const target = normalize(text)
  return words.every((word) => target.includes(word))
}

const timeFormat = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' })

/** "14:05" */
export function formatTime(ms: number): string {
  return timeFormat.format(ms)
}
