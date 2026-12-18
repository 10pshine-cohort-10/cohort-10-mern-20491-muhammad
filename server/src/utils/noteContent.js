import sanitizeHtml from "sanitize-html";
import { decode } from "entities";

const NOTE_TAGS = [
    "p",
    "br",
    "strong",
    "b",
    "em",
    "i",
    "u",
    "h1",
    "h2",
    "h3",
    "ul",
    "ol",
    "li",
    "blockquote",
    "pre",
    "code",
];

/** @param {string} content */
export const sanitizeNoteContent = (content) => {
    return sanitizeHtml(content, {
        allowedTags: NOTE_TAGS,
        allowedAttributes: {},
        nonTextTags: ["script", "style", "textarea", "option", "iframe", "noembed", "noframes", "noscript", "svg", "math", "object", "embed", "template"],
        enforceHtmlBoundary: true,
    });
};

/** @param {string} content */
export const plainTextToRichContent = (content) => content
    .split(/\r\n?|\n/)
    .map((line) => {
        const escaped = line
            .replaceAll("&", "&amp;")
            .replaceAll("<", "&lt;")
            .replaceAll(">", "&gt;");

        return `<p>${escaped || "<br>"}</p>`;
    })
    .join("");

/** @param {string} content */
export const richContentToPlainText = (content) => {
    const safeContent = sanitizeNoteContent(content);
    const structuralBoundary = Symbol("structural boundary");
    const explicitLineBreak = Symbol("explicit line break");
    const emptyBlock = Symbol("empty block");
    const events = [];
    const tags = /<p>\s*<br\s*\/?\s*>\s*<\/p>|<br\s*\/?\s*>|<\/?(?:p|h1|h2|h3|li|blockquote|pre|ul|ol)\b[^>]*>|<[^>]+>/gi;
    let cursor = 0;

    for (const match of safeContent.matchAll(tags)) {
        const text = decode(safeContent.slice(cursor, match.index));
        if (text) events.push(text);

        if (/^<p>\s*<br\b/i.test(match[0])) {
            events.push(emptyBlock);
        } else if (/^<br\b/i.test(match[0])) {
            events.push(explicitLineBreak);
        } else if (/^<\//.test(match[0]) && /<\/(?:p|h1|h2|h3|li|blockquote|pre|ul|ol)\s*>$/i.test(match[0])) {
            events.push(structuralBoundary);
        } else if (/^<(?:p|h1|h2|h3|li|blockquote|pre|ul|ol)\b/i.test(match[0]) && events.some((event) => typeof event === "string" && event.length > 0)) {
            events.push(structuralBoundary);
        }

        cursor = match.index + match[0].length;
    }

    const trailingText = decode(safeContent.slice(cursor));
    if (trailingText) events.push(trailingText);

    while (events[0] === structuralBoundary) events.shift();
    while (events.at(-1) === structuralBoundary) events.pop();

    const output = [];
    let previousWasStructural = false;
    for (const event of events) {
        if (event === structuralBoundary) {
            if (!previousWasStructural) output.push("\n");
            previousWasStructural = true;
        } else if (event === explicitLineBreak) {
            output.push("\n");
            previousWasStructural = false;
        } else if (event === emptyBlock) {
            if (output.length > 0) output.push("\n");
            previousWasStructural = true;
        } else {
            output.push(event);
            previousWasStructural = false;
        }
    }

    return output.join("");
};

/** @param {string} text @returns {number} */
const countCharacters = (text) => {
    const segmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" });
    return Array.from(segmenter.segment(text)).length;
};

/** @param {string} text @returns {boolean} */
const hasVisibleText = (text) => text.replace(/[\s\p{Cf}]/gu, "").length > 0;

/** @param {string} content @param {"plain" | "rich"} [contentFormat] */
export const getNoteTextLength = (content, contentFormat = "plain") => {
    const text = contentFormat === "rich"
        ? richContentToPlainText(content)
        : content;

    const lines = text.split(/\r\n?|\n/);
    return hasVisibleText(text) ? lines.reduce((total, block) => total + countCharacters(block), 0) + lines.length - 1 : 0;
};
