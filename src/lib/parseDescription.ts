export type DescriptionSegment =
  | { type: 'text'; text: string }
  | { type: 'link'; label: string; href: string; external: boolean }

const INLINE_LINK_RE = /\[([^\]]+)\]\(([^)\s]+)\)/g

function classifyHref(rawHref: string): { href: string; external: boolean } | null {
  if (/^https?:\/\//i.test(rawHref)) {
    return { href: rawHref, external: true }
  }
  if (/^(mailto:|\/(?!\/)|\.{1,2}\/|#)/i.test(rawHref)) {
    return { href: rawHref, external: false }
  }
  return null
}

export function parseDescription(description: string): DescriptionSegment[] {
  const segments: DescriptionSegment[] = []
  let lastIndex = 0

  for (const match of description.matchAll(INLINE_LINK_RE)) {
    const start = match.index ?? 0
    if (start > lastIndex) {
      segments.push({ type: 'text', text: description.slice(lastIndex, start) })
    }

    const [raw, label, rawHref] = match
    const classified = classifyHref(rawHref)

    if (classified) {
      segments.push({
        type: 'link',
        label,
        href: classified.href,
        external: classified.external,
      })
    } else {
      segments.push({ type: 'text', text: raw })
    }

    lastIndex = start + raw.length
  }

  if (lastIndex < description.length) {
    segments.push({ type: 'text', text: description.slice(lastIndex) })
  }

  return segments
}
