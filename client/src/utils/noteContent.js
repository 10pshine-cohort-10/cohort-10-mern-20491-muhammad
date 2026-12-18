const BLOCK_TAGS = new Set(['p', 'h1', 'h2', 'h3', 'li', 'blockquote', 'pre', 'ul', 'ol'])

/** Decode HTML text entities using the browser parser, with a portable test fallback. @param {string} text @returns {string} */
const decodeText = (text) => {
  if (typeof DOMParser !== 'undefined') {
    return new DOMParser().parseFromString(text, 'text/html').documentElement.textContent || ''
  }

  /** @type {Record<string, string>} */
  const namedEntities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0' }
  return text.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (entity, value) => {
    if (value[0] === '#') {
      const codePoint = value[1]?.toLowerCase() === 'x'
        ? Number.parseInt(value.slice(2), 16)
        : Number.parseInt(value.slice(1), 10)
      return Number.isFinite(codePoint) && codePoint <= 0x10ffff
        ? String.fromCodePoint(codePoint)
        : entity
    }
    return namedEntities[value] ?? entity
  })
}

/**
 * Convert sanitized rich HTML to the visible text contract used for character counting:
 * block boundaries and <br> become one newline, inline markup adds none, and empty
 * paragraph placeholders preserve blank lines without contributing visible text.
 * @param {string} sanitizedHtml
 * @returns {string}
 */
export const richContentToVisibleText = (sanitizedHtml) => {
  const html = sanitizedHtml.replace(
    /<(script|style|textarea|option|iframe|noembed|noframes|noscript|object|embed|svg|math|template)\b[^>]*>[\s\S]*?<\/\1\s*>|<(?:script|style|textarea|option|iframe|noembed|noframes|noscript|object|embed|svg|math|template)\b[^>]*\/?>/gi,
    '',
  )
  const structural = Symbol('structural boundary')
  const lineBreak = Symbol('explicit line break')
  const emptyBlock = Symbol('empty block')
  const events = []
  const tags = /<p>\s*<br\s*\/?\s*>\s*<\/p>|<br\s*\/?\s*>|<\/?(?:p|h1|h2|h3|li|blockquote|pre|ul|ol)\b[^>]*>|<[^>]+>/gi
  let cursor = 0

  for (const match of html.matchAll(tags)) {
    const precedingText = decodeText(html.slice(cursor, match.index))
    if (precedingText) events.push(precedingText)

    if (/^<p>\s*<br\b/i.test(match[0])) events.push(emptyBlock)
    else if (/^<br\b/i.test(match[0])) events.push(lineBreak)
    else if (/^<\//.test(match[0])) {
      const closingTag = match[0].slice(2).match(/^\w+/)?.[0]
      if (closingTag && BLOCK_TAGS.has(closingTag)) events.push(structural)
    }
    else {
      const openingTag = match[0].slice(1).match(/^\w+/)?.[0]
      if (openingTag && BLOCK_TAGS.has(openingTag) && events.some((event) => typeof event === 'string' && event.length > 0)) {
        events.push(structural)
      }
    }
    cursor = match.index + match[0].length
  }
  const trailingText = decodeText(html.slice(cursor))
  if (trailingText) events.push(trailingText)

  while (events[0] === structural) events.shift()
  while (events.at(-1) === structural) events.pop()

  const output = []
  let previousWasStructural = false
  for (const event of events) {
    if (event === structural) {
      if (!previousWasStructural) output.push('\n')
      previousWasStructural = true
    } else if (event === lineBreak) {
      output.push('\n')
      previousWasStructural = false
    } else if (event === emptyBlock) {
      if (output.length > 0) output.push('\n')
      previousWasStructural = true
    } else {
      output.push(event)
      previousWasStructural = false
    }
  }
  return output.join('')
}

/** @param {string} content @returns {string} */
export const toPlainTextEditorHtml = (content) => content
  .split(/\r\n?|\n/)
  .map((line) => {
    const escaped = line
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
    return `<p>${escaped || '<br>'}</p>`
  })
  .join('')

/** @param {string} text @returns {number} */
export const countCharacters = (text) => {
  const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' })
  const lines = text.split(/\r\n?|\n/)
  return lines.reduce((count, line) => count + Array.from(segmenter.segment(line)).length, 0) + lines.length - 1
}

/** @param {string} text @returns {boolean} */
export const hasVisibleText = (text) => text.replace(/[\s\p{Cf}]/gu, '').length > 0
