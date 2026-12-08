
import { expect } from "chai";
import request from "supertest";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";

import app from "../src/app.js";
import User from "../src/models/User.js";
import Note from "../src/models/Note.js";

let mongoServer;
let token;
let userId;
let secondUserId;

process.env.JWT_SECRET = "test_secret_for_authentication_only";
process.env.JWT_EXPIRES_IN = "1d";

before(async function () {
    this.timeout(120000);

    mongoServer = await MongoMemoryServer.create();

    await mongoose.connect(mongoServer.getUri());
});

after(async function () {
    this.timeout(120000);

    let disconnectError;

    try {
        await mongoose.disconnect();
    } catch (error) {
        disconnectError = error;
    }

    try {
        if (mongoServer) {
            await mongoServer.stop();
        }
    } catch (error) {
        if (!disconnectError) {
            throw error;
        }
    }

    if (disconnectError) {
        throw disconnectError;
    }
});

beforeEach(async () => {
    await User.deleteMany({});
    await Note.deleteMany({});

    const user = await request(app)
        .post("/api/auth/register")
        .send({
            name: "Muhammad Noor",
            email: "noor@example.com",
            password: "Password123",
        });

    token = user.body.data.token;
    userId = user.body.data.user.id;

    const secondUser = await request(app)
        .post("/api/auth/register")
        .send({
            name: "Another User",
            email: "another@example.com",
            password: "Password123",
        });

    secondUserId = secondUser.body.data.user.id;
});

describe("Notes API", () => {
    describe("POST /api/notes", () => {
        it("should reject URL-encoded requests", async () => {
    const response = await request(app)
        .post("/api/notes")
        .set("Authorization", `Bearer ${token}`)
        .type("form")
        .send({
            title: "My Note",
            content: "Note content",
        });

    expect(response.status).to.equal(415);
    expect(response.body.success).to.equal(false);
    expect(response.body.message).to.equal(
        "Notes API only accepts application/json requests"
    );
});
        it("should create a new note", async () => {
            const response = await request(app)
                .post("/api/notes")
                .set("Authorization", `Bearer ${token}`)
                .send({
                    title: "My First Note",
                    content: "This is my first note.",
                });

            expect(response.status).to.equal(201);
            expect(response.body.success).to.equal(true);
            expect(response.body.data.title).to.equal("My First Note");
            expect(response.body.data.content).to.equal("This is my first note.");
            expect(response.body.data.user).to.equal(userId);
        });

        it("should not create a note without logging in", async () => {
            const response = await request(app)
                .post("/api/notes")
                .send({
                    title: "My Note",
                    content: "Note content",
                });

            expect(response.status).to.equal(401);
        });

        it("should reject a note with invalid data", async () => {
            const response = await request(app)
                .post("/api/notes")
                .set("Authorization", `Bearer ${token}`)
                .send({
                    title: "",
                    content: "",
                });

            expect(response.status).to.equal(400);
        });

        it("should not allow users to set the note owner themselves", async () => {
            const response = await request(app)
                .post("/api/notes")
                .set("Authorization", `Bearer ${token}`)
                .send({
                    title: "My Note",
                    content: "Note content",
                    user: secondUserId,
                });

            expect(response.status).to.equal(400);
        });
    });

    describe("GET /api/notes", () => {
        it("should return only the notes of the logged-in user", async () => {
            await Note.create([
                {
                    title: "My Note",
                    content: "My content",
                    user: userId,
                },
                {
                    title: "Another User's Note",
                    content: "Private content",
                    user: secondUserId,
                },
            ]);

            const response = await request(app)
                .get("/api/notes")
                .set("Authorization", `Bearer ${token}`);

            expect(response.status).to.equal(200);
            expect(response.body.success).to.equal(true);
            expect(response.body.data).to.have.lengthOf(1);
            expect(response.body.data[0].title).to.equal("My Note");
        });

        it("should not return notes without logging in", async () => {
            const response = await request(app).get("/api/notes");

            expect(response.status).to.equal(401);
        });
    });

    describe("GET /api/notes/:id", () => {
        it("should return a note by its ID", async () => {
            const note = await Note.create({
                title: "My Note",
                content: "My content",
                user: userId,
            });

            const response = await request(app)
                .get(`/api/notes/${note._id}`)
                .set("Authorization", `Bearer ${token}`);

            expect(response.status).to.equal(200);
            expect(response.body.data.title).to.equal("My Note");
        });

        it("should not return another user's note", async () => {
            const note = await Note.create({
                title: "Private Note",
                content: "Private content",
                user: secondUserId,
            });

            const response = await request(app)
                .get(`/api/notes/${note._id}`)
                .set("Authorization", `Bearer ${token}`);

            expect(response.status).to.equal(404);
        });

        it("should reject an invalid note ID", async () => {
            const response = await request(app)
                .get("/api/notes/invalid-id")
                .set("Authorization", `Bearer ${token}`);

            expect(response.status).to.equal(400);
        });
    });

    describe("PATCH /api/notes/:id", () => {
        it("should update a note", async () => {
            const note = await Note.create({
                title: "Old Title",
                content: "Old content",
                user: userId,
            });

            const response = await request(app)
                .patch(`/api/notes/${note._id}`)
                .set("Authorization", `Bearer ${token}`)
                .send({
                    title: "Updated Title",
                });

            expect(response.status).to.equal(200);
            expect(response.body.data.title).to.equal("Updated Title");
            expect(response.body.data.content).to.equal("Old content");
        });

        it("should reject an empty update", async () => {
            const note = await Note.create({
                title: "My Note",
                content: "My content",
                user: userId,
            });

            const response = await request(app)
                .patch(`/api/notes/${note._id}`)
                .set("Authorization", `Bearer ${token}`)
                .send({});

            expect(response.status).to.equal(400);
        });

        it("should not update another user's note", async () => {
            const note = await Note.create({
                title: "Private Note",
                content: "Private content",
                user: secondUserId,
            });

            const response = await request(app)
                .patch(`/api/notes/${note._id}`)
                .set("Authorization", `Bearer ${token}`)
                .send({
                    title: "Changed Title",
                });

            expect(response.status).to.equal(404);
        });
    });

    describe("DELETE /api/notes/:id", () => {
        it("should delete a note", async () => {
            const note = await Note.create({
                title: "My Note",
                content: "My content",
                user: userId,
            });

            const response = await request(app)
                .delete(`/api/notes/${note._id}`)
                .set("Authorization", `Bearer ${token}`);

            expect(response.status).to.equal(200);
            expect(response.body.success).to.equal(true);

            const deletedNote = await Note.findById(note._id);

            expect(deletedNote).to.equal(null);
        });

        it("should not delete another user's note", async () => {
            const note = await Note.create({
                title: "Private Note",
                content: "Private content",
                user: secondUserId,
            });

            const response = await request(app)
                .delete(`/api/notes/${note._id}`)
                .set("Authorization", `Bearer ${token}`);

            expect(response.status).to.equal(404);
        });
    });
});
