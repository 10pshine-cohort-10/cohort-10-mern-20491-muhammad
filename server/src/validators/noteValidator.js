import { z } from "zod";

export const createNoteSchema = z.object({
    title: z
        .string()
        .trim()
        .min(1, "Title is required")
        .max(100, "Title cannot exceed 100 characters"),

    content: z
        .string()
        .trim()
        .min(1, "Content is required")
        .max(10000, "Content cannot exceed 10000 characters"),
}).strict();

export const updateNoteSchema = z.object({
    title: z
        .string()
        .trim()
        .min(1, "Title cannot be empty")
        .max(100, "Title cannot exceed 100 characters")
        .optional(),

    content: z
        .string()
        .trim()
        .min(1, "Content cannot be empty")
        .max(10000, "Content cannot exceed 10000 characters")
        .optional(),
})
    .strict()
    .refine((data) => Object.keys(data).length > 0, {
        message: "At least one field is required",
    });
