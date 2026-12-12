// Heading anchors, shared by the markdown plugin (on rendered HTML) and the
// search (on markdown source), so search results link to the same ids.

/** `Hello <code>world</code>` or `Hello \`world\`` → `hello-world` */
const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/<[^>]+>|&\w+;/g, '')
    .replace(/[^\w]+/g, '-')
    .replace(/^-|-$/g, '')

/** Unique ids in document order: a repeated heading gets -2, -3… */
export const slugger = () => {
  const used = new Map<string, number>()
  return (text: string) => {
    const plain = slug(text)
    const n = (used.get(plain) ?? 0) + 1
    used.set(plain, n)
    return n > 1 ? `${plain}-${n}` : plain
  }
}

/**
 * `##`/`###` headings of a markdown source with the ids the page renders
 * (code blocks skipped). Used by the search, and checked by the prerender.
 */
export const headings = (md: string) => {
  const anchorOf = slugger()
  const out: { level: 2 | 3; text: string; id: string; line: number }[] = []
  let fence = false
  md.split('\n').forEach((line, i) => {
    if (line.startsWith('```')) fence = !fence
    const h = !fence && /^(##|###) (.+)/.exec(line)
    // escaped like markdown-it does, so `<View>` gives `view` as on the page
    if (h)
      out.push({
        level: h[1] === '##' ? 2 : 3,
        text: h[2],
        id: anchorOf(h[2].replace(/</g, '&lt;').replace(/>/g, '&gt;')),
        line: i,
      })
  })
  return out
}
