import mongoose from "mongoose";
import Note from "../models/Note.js";
import {
    getNoteTextLength,
    plainTextToRichContent,
    richContentToPlainText,
    sanitizeNoteContent,
} from "../utils/noteContent.js";

const validateUpdatedContent = (content, contentFormat) => {
    const normalizedContent = contentFormat === "rich"
        ? sanitizeNoteContent(content)
        : content;
    const contentLength = getNoteTextLength(normalizedContent, contentFormat);

    if (contentLength === 0) {
        const error = new Error("Content is required");
        error.statusCode = 400;
        throw error;
    }

    if (contentLength > 10000) {
        const error = new Error("Content cannot exceed 10000 characters");
        error.statusCode = 400;
        throw error;
    }

    return normalizedContent;
};

const validateNoteId = (noteId) => {
    if (!mongoose.isValidObjectId(noteId)) {
        const error = new Error("Invalid note ID");
        error.statusCode = 400;
        throw error;
    }
};

export const createNote = async (noteData, userId) => {
    const note = await Note.create({
        title: noteData.title,
        content: noteData.content,
        contentFormat: noteData.contentFormat ?? "plain",
        user: userId,
    });

    return note;
};

export const getAllNotes = async (userId) => {
    const notes = await Note.find({ user: userId }).sort({
        updatedAt: -1,
    });

    return notes;
};

export const getNoteById = async (noteId, userId) => {
    validateNoteId(noteId);

    const note = await Note.findOne({
        _id: noteId,
        user: userId,
    });

    if (!note) {
        const error = new Error("Note not found");
        error.statusCode = 404;
        throw error;
    }

    return note;
};

export const updateNote = async (noteId, userId, noteData) => {
    validateNoteId(noteId);

    const existingNote = await Note.findOne({
        _id: noteId,
        user: userId,
    });

    if (!existingNote) {
        const error = new Error("Note not found");
        error.statusCode = 404;
        throw error;
    }

    const existingFormat = existingNote.contentFormat ?? "plain";
    const contentFormat = noteData.contentFormat
        ?? existingNote.contentFormat
        ?? "plain";
    const formatChanged = noteData.contentFormat !== undefined
        && contentFormat !== existingFormat;
    const contentSupplied = noteData.content !== undefined;
    const update = { ...noteData };

    if (contentSupplied) {
        update.content = validateUpdatedContent(noteData.content, contentFormat);
    } else if (formatChanged) {
        const convertedContent = contentFormat === "rich"
            ? plainTextToRichContent(existingNote.content)
            : richContentToPlainText(existingNote.content);

        update.content = validateUpdatedContent(convertedContent, contentFormat);
    }

    if (contentSupplied || noteData.contentFormat !== undefined) {
        update.contentFormat = contentFormat;
    }

    const note = await Note.findOneAndUpdate(
        {
            _id: noteId,
            user: userId,
        },
        {
            $set: update,
        },
        {
            returnDocument: "after",
            runValidators: true,
        }
    );

    if (!note) {
        const error = new Error("Note not found");
        error.statusCode = 404;
        throw error;
    }

    return note;
};

export const deleteNote = async (noteId, userId) => {
    validateNoteId(noteId);

    const note = await Note.findOneAndDelete({
        _id: noteId,
        user: userId,
    });

    if (!note) {
        const error = new Error("Note not found");
        error.statusCode = 404;
        throw error;
    }

    return note;
};
