import { expect } from "chai";
import { getNoteTextLength, plainTextToRichContent, richContentToPlainText, sanitizeNoteContent } from "../src/utils/noteContent.js";

describe("richContentToPlainText", () => {
    it("separates adjacent paragraphs and headings", () => {
        expect(richContentToPlainText("<p>First</p><p>Second</p>")).to.equal("First\nSecond");
        expect(richContentToPlainText("<h1>Heading</h1><p>Text</p>")).to.equal("Heading\nText");
    });

    it("does not duplicate boundaries for Tiptap list items with nested paragraphs", () => {
        expect(richContentToPlainText(
            "<ul><li><p>First</p></li><li><p>Second</p></li></ul>"
        )).to.equal("First\nSecond");
        expect(richContentToPlainText(
            "<ol><li><p>One</p></li><li><p>Two</p></li></ol>"
        )).to.equal("One\nTwo");
    });

    it("preserves explicit line breaks and avoids duplicate nested block boundaries", () => {
        expect(richContentToPlainText("<p>First<br>Second</p>")).to.equal("First\nSecond");
        expect(richContentToPlainText("<blockquote><p>Quoted text</p></blockquote>")).to.equal("Quoted text");
    });

    it("retains readable text from nested formatting without its tags", () => {
        expect(richContentToPlainText(
            "<p><strong>Bold</strong> <em>italic</em> <u>underlined</u> <code>code</code></p>"
        )).to.equal("Bold italic underlined code");
    });

    it("decodes HTML entities", () => {
        expect(richContentToPlainText("<p>&amp; &lt; &gt; &nbsp;</p>")).to.equal("& < > \u00a0");
    });

    it("preserves literal and entity-encoded private-use characters", () => {
        const privateUseCharacter = String.fromCodePoint(0xe000);

        expect(richContentToPlainText(`<p>Literal ${privateUseCharacter} text</p>`))
            .to.equal(`Literal ${privateUseCharacter} text`);
        expect(richContentToPlainText("<p>Encoded &#xE000; text</p>"))
            .to.equal(`Encoded ${privateUseCharacter} text`);
    });

    it("returns empty text for empty blocks and preserves whitespace-only text", () => {
        expect(richContentToPlainText("")).to.equal("");
        expect(richContentToPlainText("<p><br></p>")).to.equal("");
        expect(richContentToPlainText("<p> \t </p>")).to.equal(" \t ");
    });

    it("handles text before blocks and ignores an empty editor placeholder", () => {
        expect(richContentToPlainText("Intro<p>Body</p>")).to.equal("Intro\nBody");
        expect(richContentToPlainText("<p><br></p>")).to.equal("");
    });

    it("counts graphemes without joining text across HTML blocks", () => {
        expect(getNoteTextLength("<p>e</p><p>\u0301</p>", "rich")).to.equal(3);
        expect(getNoteTextLength("<p>e\u0301</p>", "rich")).to.equal(1);
    });

    it("counts rich HTML using the shared visible-text boundary rules", () => {
        const cases = [
            ["<p>e</p><p>\u0301</p>", 3],
            ["<p>e\u0301</p>", 1],
            ["<p>First</p><p>Second</p>", 12],
            ["<p>First<br>Second</p>", 12],
            ["<h1>Title</h1><ul><li><p>One</p></li><li><p>Two</p></li></ul>", 13],
            ["<blockquote><p>Quote</p></blockquote><pre><code>x &amp; y</code></pre>", 11],
            ["<p><strong>Broken &amp; safe", 13],
            ["<p>First</p><p><br></p><p>Second</p>", 13],
            ["<p>A</p><p><br></p><p><br></p><p>B</p>", 5],
            ["<p>&amp; &lt; &gt; &nbsp;</p>", 7],
            ["<p>👨‍👩‍👧‍👦</p>", 1],
            ["<p>🇵🇰 👍🏽</p>", 3],
            ["<p>\u200b\u200d\ufeff</p>", 0],
        ];

        for (const [html, expectedLength] of cases) {
            expect(getNoteTextLength(html, "rich")).to.equal(expectedLength);
        }
    });

    it("applies the grapheme limit at exactly 10000 visible characters", () => {
        expect(getNoteTextLength(`<p>${"x".repeat(10000)}</p>`, "rich")).to.equal(10000);
        expect(getNoteTextLength(`<p>${"x".repeat(10001)}</p>`, "rich")).to.equal(10001);
        expect(getNoteTextLength(`<p>${"&amp;".repeat(10000)}</p>`, "rich")).to.equal(10000);
        expect(getNoteTextLength(`<p>${"👩🏽‍💻".repeat(10000)}</p>`, "rich")).to.equal(10000);
    });

    it("sanitizes unsupported formatting, attributes, URLs, and executable elements", () => {
        const sanitized = sanitizeNoteContent(
            '<p onclick="run()"><s>Strike</s><a href="javascript:run()">Link</a>'
                + '<img src=x onerror="run()"><script>unsafe()</script><style>unsafe</style></p>'
        );

        expect(sanitized).not.to.match(/onclick|javascript:|onerror|<s|<a|<img|<script|<style/i);
        expect(richContentToPlainText(sanitized)).to.include("StrikeLink");
        expect(richContentToPlainText(sanitized)).not.to.include("unsafe");
        expect(richContentToPlainText("<p>Before<iframe>hidden</iframe><svg>hidden</svg><textarea>hidden</textarea>After</p>"))
            .to.equal("BeforeAfter");
    });

    it("handles malformed blocks, headings, lists, quotes, code, and entity text", () => {
        expect(richContentToPlainText("Intro<p>Body</p>")).to.equal("Intro\nBody");
        expect(richContentToPlainText("<h1>Title</h1><ul><li><p>One</p></li><li><p>Two</p></li></ul>"))
            .to.equal("Title\nOne\nTwo");
        expect(richContentToPlainText("<blockquote><p>Quote</p></blockquote><pre><code>x &amp; y</code></pre>"))
            .to.equal("Quote\nx & y");
        expect(richContentToPlainText("<p><strong>Broken &amp; safe"))
            .to.equal("Broken & safe");
    });

    it("round trips blank lines", () => {
        expect(richContentToPlainText(plainTextToRichContent("A\n\nB"))).to.equal("A\n\nB");
        expect(richContentToPlainText(plainTextToRichContent("  leading and trailing  ")))
            .to.equal("  leading and trailing  ");
    });

    it("sanitizes unsafe elements before extracting text", () => {
        expect(richContentToPlainText("<p>Safe<script>unsafe()</script></p>")).to.equal("Safe");
    });
});
