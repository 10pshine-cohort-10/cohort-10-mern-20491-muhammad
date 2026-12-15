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

export const countCharacters = (text) => {
  const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' })
  return Array.from(segmenter.segment(text)).length
}

export const hasVisibleText = (text) => text.replace(/[\s\p{Cf}]/gu, '').length > 0
