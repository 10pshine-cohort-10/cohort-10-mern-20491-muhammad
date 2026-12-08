import {
    createNote as createNoteService,
    getAllNotes as getAllNotesService,
    getNoteById as getNoteByIdService,
    updateNote as updateNoteService,
    deleteNote as deleteNoteService,
} from "../services/noteService.js";

export const createNote = async (req, res, next) => {
    try {
        const note = await createNoteService(req.body, req.user.userId);

        res.status(201).json({
            success: true,
            message: "Note created successfully",
            data: note,
        });
    } catch (error) {
        next(error);
    }
};

export const getAllNotes = async (req, res, next) => {
    try {
        const notes = await getAllNotesService(req.user.userId);

        res.status(200).json({
            success: true,
            data: notes,
        });
    } catch (error) {
        next(error);
    }
};

export const getNoteById = async (req, res, next) => {
    try {
        const note = await getNoteByIdService(
            req.params.id,
            req.user.userId
        );

        res.status(200).json({
            success: true,
            data: note,
        });
    } catch (error) {
        next(error);
    }
};

export const updateNote = async (req, res, next) => {
    try {
        const note = await updateNoteService(
            req.params.id,
            req.user.userId,
            req.body
        );

        res.status(200).json({
            success: true,
            message: "Note updated successfully",
            data: note,
        });
    } catch (error) {
        next(error);
    }
};

export const deleteNote = async (req, res, next) => {
    try {
        await deleteNoteService(req.params.id, req.user.userId);

        res.status(200).json({
            success: true,
            message: "Note deleted successfully",
        });
    } catch (error) {
        next(error);
    }
};
