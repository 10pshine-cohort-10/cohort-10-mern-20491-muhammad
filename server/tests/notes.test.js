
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

        it("should preserve every supported formatting tag and remove unsafe HTML", async () => {
            const response = await request(app)
                .post("/api/notes")
                .set("Authorization", `Bearer ${token}`)
                .send({
                    title: "Formatted Note",
                    contentFormat: "rich",
                    content: '<p><br><strong>strong</strong><b>bold</b><em>em</em><i>italic</i><u>underlined</u></p>'
                        + '<h1>one</h1><h2>two</h2><h3>three</h3><ul><li>bullet</li></ul>'
                        + '<ol><li>number</li></ol><blockquote>quote</blockquote><pre><code>code</code></pre>'
                        + '<p onclick="alert(1)"><a href="javascript:alert(3)">unsafe link</a>'
                        + '<script>alert("xss")</script><img src=x onerror="alert(2)"></p>',
                });

            expect(response.status).to.equal(201);
            for (const tag of ["p", "br", "strong", "b", "em", "i", "u", "h1", "h2", "h3", "ul", "ol", "li", "blockquote", "pre", "code"]) {
                expect(response.body.data.content).to.match(new RegExp(`<${tag}(?:\\s|>|\\/)`, "i"));
            }
            expect(response.body.data.content).not.to.include("<script>");
            expect(response.body.data.content).not.to.include("alert(");
            expect(response.body.data.content).not.to.include("onclick");
            expect(response.body.data.content).not.to.include("onerror");
            expect(response.body.data.content).not.to.include("<img");
            expect(response.body.data.content).not.to.include("href=");
            expect(response.body.data.content).not.to.include("javascript:");
        });

        it("should count decoded HTML entities as visible characters", async () => {
            const response = await request(app)
                .post("/api/notes")
                .set("Authorization", `Bearer ${token}`)
                .send({ title: "Entities", contentFormat: "rich", content: `<p>${"&amp;".repeat(10000)}</p>` });

            expect(response.status).to.equal(201);
        });

        it("should count Unicode graphemes as visible characters", async () => {
            const response = await request(app)
                .post("/api/notes")
                .set("Authorization", `Bearer ${token}`)
                .send({ title: "Unicode", contentFormat: "rich", content: `<p>${"😀".repeat(10000)}</p>` });

            expect(response.status).to.equal(201);
        });

        it("should preserve legacy plain text with special characters and line breaks", async () => {
            const content = "Compare 2 < 3 & 5 > 4; keep <b>literal</b>\nnext line";
            const response = await request(app)
                .post("/api/notes")
                .set("Authorization", `Bearer ${token}`)
                .send({ title: "Plain text", content });

            expect(response.status).to.equal(201);
            expect(response.body.data.content).to.equal(content);
        });

        it("should count text rather than markup toward the content limit", async () => {
            const response = await request(app)
                .post("/api/notes")
                .set("Authorization", `Bearer ${token}`)
                .send({ title: "Formatted", contentFormat: "rich", content: "<p>x</p>".repeat(1500) });

            expect(response.status).to.equal(201);
            expect(response.body.data.content.length).to.be.greaterThan(10000);
        });

        it("should reject rich text with more than 10000 text characters", async () => {
            const response = await request(app)
                .post("/api/notes")
                .set("Authorization", `Bearer ${token}`)
                .send({ title: "Too long", contentFormat: "rich", content: `<p>${"x".repeat(10001)}</p>` });

            expect(response.status).to.equal(400);
        });

        it("should reject formatted content without visible text", async () => {
            const response = await request(app)
                .post("/api/notes")
                .set("Authorization", `Bearer ${token}`)
                .send({ title: "Empty", contentFormat: "rich", content: "<p><br></p>" });

            expect(response.status).to.equal(400);
        });

        it("should preserve a legacy note whose literal text looks like HTML", async () => {
            const content = "<p>Hello</p>";
            const response = await request(app)
                .post("/api/notes")
                .set("Authorization", `Bearer ${token}`)
                .send({ title: "Literal markup", content });

            expect(response.status).to.equal(201);
            expect(response.body.data.content).to.equal(content);
            expect(response.body.data.contentFormat).to.equal("plain");
        });

        it("should treat old database records without a format as plain text", async () => {
            await Note.collection.insertOne({
                title: "Old literal markup",
                content: "<p>Hello</p>",
                user: new mongoose.Types.ObjectId(userId),
                createdAt: new Date(),
                updatedAt: new Date(),
            });

            const response = await request(app)
                .get("/api/notes")
                .set("Authorization", `Bearer ${token}`);

            expect(response.status).to.equal(200);
            expect(response.body.data[0].content).to.equal("<p>Hello</p>");
            expect(response.body.data[0].contentFormat).to.equal("plain");
        });

        it("should reject whitespace-only plain and rich content", async () => {
            for (const { content, contentFormat } of [
                { content: " \t\r\n ", contentFormat: "plain" },
                { content: "<p> \t<br></p>", contentFormat: "rich" },
                { content: "<p>&nbsp;</p>", contentFormat: "rich" },
                { content: "<p>&#x200B;&#x200D;</p>", contentFormat: "rich" },
            ]) {
                const response = await request(app)
                    .post("/api/notes")
                    .set("Authorization", `Bearer ${token}`)
                    .send({ title: "Empty", content, contentFormat });

                expect(response.status).to.equal(400);
            }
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
                content: "<p>Old <strong>rich</strong> content</p>",
                contentFormat: "rich",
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
            expect(response.body.data.content).to.equal("<p>Old <strong>rich</strong> content</p>");
            expect(response.body.data.contentFormat).to.equal("rich");
        });

it("should accept 10000 visible characters when updating rich content without contentFormat", async () => {
    const note = await Note.create({
        title: "Rich note at limit",
        content: `<p>${"x".repeat(10000)}</p>`,
        contentFormat: "rich",
        user: userId,
    });

    const response = await request(app)
        .patch(`/api/notes/${note._id}`)
        .set("Authorization", `Bearer ${token}`)
        .send({
            content: `<p>${"y".repeat(10000)}</p>`,
        });

    expect(response.status).to.equal(200);
    expect(response.body.data.contentFormat).to.equal("rich");
    expect(response.body.data.content).to.equal(`<p>${"y".repeat(10000)}</p>`);
});

        it("should preserve and apply a rich note format when only content is updated", async () => {
            const note = await Note.create({
                title: "Rich note",
                content: "<p>Original</p>",
                contentFormat: "rich",
                user: userId,
            });

            const response = await request(app)
                .patch(`/api/notes/${note._id}`)
                .set("Authorization", `Bearer ${token}`)
                .send({ content: '<p><strong>Updated</strong><script>alert("xss")</script></p>' });

            expect(response.status).to.equal(200);
            expect(response.body.data.contentFormat).to.equal("rich");
            expect(response.body.data.content).to.include("<strong>Updated</strong>");
            expect(response.body.data.content).not.to.include("<script>");
            expect(response.body.data.content).not.to.include("alert(");
        });

        it("should escape literal HTML when converting plain content to rich without supplying content", async () => {
            const note = await Note.create({
                title: "Plain note",
                content: "Look at <p>Hello</p> & <script>alert(1)</script>",
                contentFormat: "plain",
                user: userId,
            });

            const response = await request(app)
                .patch(`/api/notes/${note._id}`)
                .set("Authorization", `Bearer ${token}`)
                .send({ contentFormat: "rich" });

            expect(response.status).to.equal(200);
            expect(response.body.data.contentFormat).to.equal("rich");
            expect(response.body.data.content).to.equal(
                "<p>Look at &lt;p&gt;Hello&lt;/p&gt; &amp; &lt;script&gt;alert(1)&lt;/script&gt;</p>"
            );
        });

        it("should convert rich blocks and formatting into readable plain text", async () => {
            const note = await Note.create({
                title: "Formatted note",
                content: "<h1>Heading</h1><p><strong>Bold</strong> text</p><ul><li>First</li><li>Second</li></ul>",
                contentFormat: "rich",
                user: userId,
            });

            const response = await request(app)
                .patch(`/api/notes/${note._id}`)
                .set("Authorization", `Bearer ${token}`)
                .send({ contentFormat: "plain" });

            expect(response.status).to.equal(200);
            expect(response.body.data.contentFormat).to.equal("plain");
            expect(response.body.data.content).to.equal("Heading\nBold text\nFirst\nSecond");
            expect(response.body.data.content).not.to.match(/<[^>]+>/);
        });

        it("should sanitize and preserve rich text when updating an existing note", async () => {
            const note = await Note.create({
                title: "Old Title",
                content: "Old plain content",
                user: userId,
            });

            const response = await request(app)
                .patch(`/api/notes/${note._id}`)
                .set("Authorization", `Bearer ${token}`)
                .send({ contentFormat: "rich", content: '<p><strong>Updated</strong><script>alert("xss")</script></p>' });

            expect(response.status).to.equal(200);
            expect(response.body.data.content).to.include("<strong>Updated</strong>");
            expect(response.body.data.content).not.to.include("<script>");
            expect(response.body.data.content).not.to.include("alert(");
        });

        it("should reject an oversized content update", async () => {
            const note = await Note.create({
                title: "Length Check",
                content: "Original content",
                user: userId,
            });

            const response = await request(app)
                .patch(`/api/notes/${note._id}`)
                .set("Authorization", `Bearer ${token}`)
                .send({ contentFormat: "rich", content: `<p>${"x".repeat(10001)}</p>` });

            expect(response.status).to.equal(400);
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
