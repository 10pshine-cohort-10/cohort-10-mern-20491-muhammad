import { expect } from "chai";
import { richContentToPlainText } from "../src/utils/noteContent.js";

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
        expect(richContentToPlainText("<p><br></p>")).to.equal("\n");
        expect(richContentToPlainText("<p> \t </p>")).to.equal(" \t ");
    });

    it("sanitizes unsafe elements before extracting text", () => {
        expect(richContentToPlainText("<p>Safe<script>unsafe()</script></p>")).to.equal("Safe");
    });
});
