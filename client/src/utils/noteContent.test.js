import assert from 'node:assert/strict'
import test from 'node:test'
import { countCharacters, hasVisibleText, toPlainTextEditorHtml } from './noteContent.js'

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

test('rejects whitespace and invisible-only editor content', () => {
  assert.equal(hasVisibleText(' \t\n\u00a0'), false)
  assert.equal(hasVisibleText('\u200b\u200d\ufeff'), false)
  assert.equal(hasVisibleText('😀'), true)
})
