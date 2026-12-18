import { z } from "zod";
import { getNoteTextLength, sanitizeNoteContent } from "../utils/noteContent.js";

const noteContentFormat = z.enum(["plain", "rich"]);

/** @param {string} content @param {"plain" | "rich"} contentFormat @returns {string} */
const normalizeContent = (content, contentFormat) => (
    contentFormat === "rich" ? sanitizeNoteContent(content) : content
);

/** @param {{content?: string, contentFormat?: "plain" | "rich"}} data @param {import('zod').RefinementCtx} context @returns {void} */
const validateContent = (data, context) => {
    if (data.content === undefined) return;

    const contentFormat = data.contentFormat ?? "plain";
    const normalizedContent = normalizeContent(data.content, contentFormat);
    const textLength = getNoteTextLength(normalizedContent, contentFormat);

    if (textLength === 0) {
        context.addIssue({ code: "custom", path: ["content"], message: "Content is required" });
    } else if (textLength > 10000) {
        context.addIssue({
            code: "custom",
            path: ["content"],
            message: "Content cannot exceed 10000 characters",
        });
    }
};

/** @param {{content: string, contentFormat: "plain" | "rich"}} data @returns {{content: string, contentFormat: "plain" | "rich"}} */
const saveContent = (data) => (
    data.content === undefined
        ? data
        : { ...data, content: normalizeContent(data.content, data.contentFormat ?? "plain") }
);

export const createNoteSchema = z.object({
    title: z
        .string()
        .trim()
        .min(1, "Title is required")
        .max(100, "Title cannot exceed 100 characters"),

    content: z.string(),
    contentFormat: noteContentFormat.default("plain"),
})
    .strict()
    .superRefine(validateContent)
    .transform(saveContent);

export const updateNoteSchema = z.object({
    title: z
        .string()
        .trim()
        .min(1, "Title cannot be empty")
        .max(100, "Title cannot exceed 100 characters")
        .optional(),

    content: z.string().optional(),
    contentFormat: noteContentFormat.optional(),
})
    .strict()
    .refine((data) => Object.keys(data).length > 0, {
        message: "At least one field is required",
    });
