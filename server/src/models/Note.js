import mongoose from "mongoose";
import { getNoteTextLength } from "../utils/noteContent.js";

/**
 * @typedef {Object} NoteDocument
 * @property {string} title
 * @property {string} content
 * @property {"plain" | "rich"} contentFormat
 * @property {mongoose.Types.ObjectId} user
 * @property {Date} createdAt
 * @property {Date} updatedAt
 */

/**
 * @type {mongoose.Schema<NoteDocument>}
 */
/**
 * @this {any}
 * @param {string} content
 */
function contentIsWithinLimit(content) {
    const update = typeof this.getUpdate === "function" ? this.getUpdate() : undefined;
    const contentFormat = update?.$set?.contentFormat
        ?? update?.contentFormat
        ?? this.contentFormat
        ?? "plain";

    return getNoteTextLength(content, contentFormat) <= 10000;
}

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
            validate: {
                validator: contentIsWithinLimit,
                message: "Content cannot exceed 10000 characters",
            },
        },

        contentFormat: {
            type: String,
            enum: ["plain", "rich"],
            default: "plain",
            required: true,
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
