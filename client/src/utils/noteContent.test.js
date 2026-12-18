import assert from 'node:assert/strict'
import test from 'node:test'
import { countCharacters, hasVisibleText, richContentToVisibleText, toPlainTextEditorHtml } from './noteContent.js'

test('keeps legacy plain text literal and escapes special characters while retaining lines', () => {
  const plainText = 'Compare 2 < 3 & 5 > 4; keep <b>literal</b>\nnext line\r\nlast line'

  assert.equal(
    toPlainTextEditorHtml(plainText),
    '<p>Compare 2 &lt; 3 &amp; 5 &gt; 4; keep &lt;b&gt;literal&lt;/b&gt;</p><p>next line</p><p>last line</p>',
  )
})

test('does not treat legacy HTML-looking text as editor markup', () => {
  const legacyText = '<p>Hello</p>'

  assert.equal(toPlainTextEditorHtml(legacyText), '<p>&lt;p&gt;Hello&lt;/p&gt;</p>')
  assert.equal(countCharacters(legacyText), legacyText.length)
})

test('counts all literal legacy plain-text characters, including line breaks', () => {
  const legacyText = 'first line\n<p>Hello</p> & <tag>'

  assert.equal(countCharacters(legacyText), legacyText.length)
  assert.equal(toPlainTextEditorHtml(legacyText), '<p>first line</p><p>&lt;p&gt;Hello&lt;/p&gt; &amp; &lt;tag&gt;</p>')
})

test('counts Unicode grapheme characters consistently', () => {
  assert.equal(countCharacters('A & 😀 e\u0301'), 7)
  assert.equal(countCharacters('😀'), 1)
  assert.equal(countCharacters('x'.repeat(10000)), 10000)
})

test('counts legacy line breaks and keeps graphemes in separate converted blocks independent', () => {
  assert.equal(countCharacters('a\nb'), 3)
  assert.equal(countCharacters('e\n\u0301'), 3)
  assert.equal(countCharacters('e\u0301'), 1)
})

test('counts the converted rich blocks for a legacy note containing a newline', () => {
  const converted = toPlainTextEditorHtml('a\nb')
  const editorText = richContentToVisibleText(converted)

  assert.equal(editorText, 'a\nb')
  assert.equal(countCharacters(editorText), 3)
})

test('preserves repeated spaces and tabs when converting legacy plain text', () => {
  assert.equal(toPlainTextEditorHtml('a  b\tc'), '<p>a  b\tc</p>')
})

test('uses the server rich-text visible-text contract for boundaries and graphemes', () => {
  const cases = [
    ['<p>e</p><p>\u0301</p>', 'e\n\u0301', 3],
    ['<p>e\u0301</p>', 'e\u0301', 1],
    ['<p>First</p><p>Second</p>', 'First\nSecond', 12],
    ['<p>First<br>Second</p>', 'First\nSecond', 12],
    ['<h1>Title</h1><ul><li><p>One</p></li><li><p>Two</p></li></ul>', 'Title\nOne\nTwo', 13],
    ['<blockquote><p>Quote</p></blockquote><pre><code>x &amp; y</code></pre>', 'Quote\nx & y', 11],
    ['<p><strong>Broken &amp; safe', 'Broken & safe', 13],
    ['<p>First</p><p><br></p><p>Second</p>', 'First\n\nSecond', 13],
    ['<p>A</p><p><br></p><p><br></p><p>B</p>', 'A\n\n\nB', 5],
    ['<p>&amp; &lt; &gt; &nbsp;</p>', '& < > \u00a0', 7],
    ['<p>👨‍👩‍👧‍👦</p>', '👨‍👩‍👧‍👦', 1],
    ['<p>🇵🇰 👍🏽</p>', '🇵🇰 👍🏽', 3],
    ['<p>\u200b\u200d\ufeff</p>', '\u200b\u200d\ufeff', 0],
  ]

  for (const [html, expectedText, expectedLength] of cases) {
    const text = richContentToVisibleText(html)
    assert.equal(text, expectedText)
    assert.equal(hasVisibleText(text) ? countCharacters(text) : 0, expectedLength)
  }
})

test('does not count executable or foreign embedded element contents', () => {
  assert.equal(
    richContentToVisibleText('<p>Before<script>hidden()</script><style>hidden</style><iframe>hidden</iframe><textarea>hidden</textarea>After</p>'),
    'BeforeAfter',
  )
})

test('rejects whitespace and invisible-only editor content', () => {
  assert.equal(hasVisibleText(' \t\n\u00a0'), false)
  assert.equal(hasVisibleText('\u200b\u200d\ufeff'), false)
  assert.equal(hasVisibleText('😀'), true)
})
