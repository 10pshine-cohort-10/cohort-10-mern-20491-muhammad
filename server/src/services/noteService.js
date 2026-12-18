import mongoose from "mongoose";
import Note from "../models/Note.js";
import {
    getNoteTextLength,
    plainTextToRichContent,
    richContentToPlainText,
    sanitizeNoteContent,
} from "../utils/noteContent.js";

/** @typedef {{title?: string, content?: string, contentFormat?: "plain" | "rich"}} NoteUpdate */
/** @param {string} message @param {number} statusCode @returns {Error & {statusCode: number}} */
const createServiceError = (message, statusCode) => Object.assign(new Error(message), { statusCode });

/** @param {string} content @param {"plain" | "rich"} contentFormat @returns {string} */
const validateUpdatedContent = (content, contentFormat) => {
    const normalizedContent = contentFormat === "rich"
        ? sanitizeNoteContent(content)
        : content;
    const contentLength = getNoteTextLength(normalizedContent, contentFormat);

    if (contentLength === 0) {
        throw createServiceError("Content is required", 400);
    }

    if (contentLength > 10000) {
        throw createServiceError("Content cannot exceed 10000 characters", 400);
    }

    return normalizedContent;
};

/** @param {string} noteId @returns {void} */
const validateNoteId = (noteId) => {
    if (!mongoose.isValidObjectId(noteId)) {
        throw createServiceError("Invalid note ID", 400);
    }
};

/** @param {{title: string, content: string, contentFormat?: "plain" | "rich"}} noteData @param {string} userId */
export const createNote = async (noteData, userId) => {
    const note = await Note.create({
        title: noteData.title,
        content: noteData.content,
        contentFormat: noteData.contentFormat ?? "plain",
        user: userId,
    });

    return note;
};

/** @param {string} userId */
export const getAllNotes = async (userId) => {
    const notes = await Note.find({ user: userId }).sort({
        updatedAt: -1,
    });

    return notes;
};

/** @param {string} noteId @param {string} userId */
export const getNoteById = async (noteId, userId) => {
    validateNoteId(noteId);

    const note = await Note.findOne({
        _id: noteId,
        user: userId,
    });

    if (!note) {
        throw createServiceError("Note not found", 404);
    }

    return note;
};

/** @param {string} noteId @param {string} userId @param {NoteUpdate} noteData */
export const updateNote = async (noteId, userId, noteData) => {
    validateNoteId(noteId);

    let existingNote;
    // Keep this local catch so query errors remain part of updateNote's rejection contract.
    // eslint-disable-next-line no-useless-catch
    try {
        existingNote = await Note.findOne({ _id: noteId, user: userId });
    } catch (error) {
        throw error;
    }

    if (!existingNote) {
        throw createServiceError("Note not found", 404);
    }

    const existingFormat = existingNote.contentFormat ?? "plain";
    const contentFormat = noteData.contentFormat
        ?? existingNote.contentFormat
        ?? "plain";
    const contentSupplied = noteData.content !== undefined;
    const update = { ...noteData };

    if (contentSupplied) {
        update.content = validateUpdatedContent(noteData.content ?? "", contentFormat);
        // Include the effective format so query validators count rich content correctly.
        update.contentFormat = contentFormat;
        const snapshotFormatFilter = existingFormat === "plain"
            ? { $or: [{ contentFormat: "plain" }, { contentFormat: { $exists: false } }] }
            : { contentFormat: existingFormat };
        const note = await Note.findOneAndUpdate(
            { _id: noteId, user: userId, content: existingNote.content, ...snapshotFormatFilter },
            { $set: update },
            { returnDocument: "after", runValidators: true }
        );
        if (note) return note;

        const latestNote = await Note.findOne({ _id: noteId, user: userId });
        if (!latestNote) throw createServiceError("Note not found", 404);
        throw createServiceError("Note changed while its content was being updated", 409);
    } else if (noteData.contentFormat !== undefined) {
        // Every explicit format update uses a snapshot, including requests that
        // initially appear to keep the current format.
        for (let attempt = 0; attempt < 3; attempt += 1) {
            const currentFormat = existingNote.contentFormat ?? "plain";
            // A hydrated legacy document can have the schema default even though
            // the stored field is absent, so match both representations of plain.
            const snapshotFormatFilter = currentFormat === "plain"
                ? { $or: [{ contentFormat: "plain" }, { contentFormat: { $exists: false } }] }
                : { contentFormat: currentFormat };
            const snapshotFilter = {
                _id: noteId,
                user: userId,
                content: existingNote.content,
                ...snapshotFormatFilter,
            };

            if (currentFormat === contentFormat) {
                const sameFormatUpdate = { ...update, contentFormat };
                delete sameFormatUpdate.content;
                const unchangedNote = await Note.findOneAndUpdate(
                    snapshotFilter,
                    { $set: sameFormatUpdate },
                    { returnDocument: "after", runValidators: true }
                );
                if (unchangedNote) return unchangedNote;
            } else {
                const convertedContent = contentFormat === "rich"
                    ? plainTextToRichContent(existingNote.content ?? "")
                    : richContentToPlainText(existingNote.content ?? "");
                update.content = validateUpdatedContent(convertedContent, contentFormat);
                const convertedNote = await Note.findOneAndUpdate(
                    snapshotFilter,
                    { $set: { ...update, contentFormat } },
                    { returnDocument: "after", runValidators: true }
                );
                if (convertedNote) return convertedNote;
            }

            existingNote = await Note.findOne({ _id: noteId, user: userId });
            if (!existingNote) break;
        }
        throw createServiceError("Note changed while its content format was being updated", 409);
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
        throw createServiceError("Note not found", 404);
    }

    return note;
};

/** @param {string} noteId @param {string} userId */
export const deleteNote = async (noteId, userId) => {
    validateNoteId(noteId);

    const note = await Note.findOneAndDelete({
        _id: noteId,
        user: userId,
    });

    if (!note) {
        throw createServiceError("Note not found", 404);
    }

    return note;
};
