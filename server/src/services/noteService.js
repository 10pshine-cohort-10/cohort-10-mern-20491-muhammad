import mongoose from "mongoose";
import Note from "../models/Note.js";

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

    const note = await Note.findOneAndUpdate(
        {
            _id: noteId,
            user: userId,
        },
        {
            $set: noteData,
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
