import express from "express";

import {
    createNote,
    getAllNotes,
    getNoteById,
    updateNote,
    deleteNote,
} from "../controllers/noteController.js";

import { authenticate } from "../middleware/authenticate.js";
import { validate } from "../middleware/validate.js";

import {
    createNoteSchema,
    updateNoteSchema,
} from "../validators/noteValidator.js";

const router = express.Router();

router.use(authenticate);

router.post("/", validate(createNoteSchema), createNote);
router.get("/", getAllNotes);
router.get("/:id", getNoteById);
router.patch("/:id", validate(updateNoteSchema), updateNote);
router.delete("/:id", deleteNote);

export default router;
