import mongoose from "mongoose";

/**
 * @typedef {Object} NoteDocument
 * @property {string} title
 * @property {string} content
 * @property {mongoose.Types.ObjectId} user
 * @property {Date} createdAt
 * @property {Date} updatedAt
 */

/**
 * @type {mongoose.Schema<NoteDocument>}
 */
const noteSchema = new mongoose.Schema(
    {
        title: {
            type: String,
            required: [true, "Title is required"],
            trim: true,
            maxlength: [100, "Title cannot exceed 100 characters"],
        },

        content: {
            type: String,
            required: [true, "Content is required"],
            trim: true,
            maxlength: [10000, "Content cannot exceed 10000 characters"],
        },

        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
    },
    {
        timestamps: true,
        toJSON: {
            /**
             * @param {mongoose.Document} document
             * @param {Record<string, any>} returnedObject
             * @returns {Record<string, any>}
             */
            transform: (document, returnedObject) => {
                delete returnedObject.__v;
                return returnedObject;
            },
        },
    }
);

const Note = mongoose.model("Note", noteSchema);

export default Note;