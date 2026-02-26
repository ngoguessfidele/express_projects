"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const path_1 = __importDefault(require("path"));
const promises_1 = __importDefault(require("fs/promises"));
const crypto_1 = require("crypto");
const app = (0, express_1.default)();
app.use(express_1.default.json());
const DATA_FILE = path_1.default.join(__dirname, "..", "data", "todos.json");
const PUBLIC_DIR = path_1.default.join(__dirname, "..", "public");
app.use(express_1.default.static(PUBLIC_DIR));
async function readTodos() {
    try {
        const raw = await promises_1.default.readFile(DATA_FILE, "utf-8");
        return JSON.parse(raw);
    }
    catch (err) {
        if (err.code === "ENOENT") {
            await promises_1.default.mkdir(path_1.default.dirname(DATA_FILE), { recursive: true });
            await promises_1.default.writeFile(DATA_FILE, "[]", "utf-8");
            return [];
        }
        throw err;
    }
}
async function writeTodos(todos) {
    await promises_1.default.writeFile(DATA_FILE, JSON.stringify(todos, null, 2), "utf-8");
}
app.get("/api/todos", async (req, res) => {
    const { date } = req.query;
    const todos = await readTodos();
    if (date && typeof date === "string") {
        const filtered = todos.filter((t) => t.date === date);
        return res.json(filtered);
    }
    res.json(todos);
});
app.post("/api/todos", async (req, res) => {
    const { text, date } = req.body;
    if (!text || typeof text !== "string" || !text.trim()) {
        return res.status(400).json({ error: "Invalid todo text" });
    }
    if (!date || typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        return res.status(400).json({ error: "Invalid or missing date (YYYY-MM-DD)" });
    }
    const todos = await readTodos();
    const todo = {
        id: (0, crypto_1.randomUUID)(),
        text: text.trim(),
        completed: false,
        createdAt: new Date().toISOString(),
        date,
    };
    todos.unshift(todo);
    await writeTodos(todos);
    res.status(201).json(todo);
});
app.put("/api/todos/:id", async (req, res) => {
    const { id } = req.params;
    const todos = await readTodos();
    const idx = todos.findIndex((t) => t.id === id);
    if (idx === -1)
        return res.status(404).json({ error: "Not found" });
    todos[idx].completed = !todos[idx].completed;
    await writeTodos(todos);
    res.json(todos[idx]);
});
app.delete("/api/todos/:id", async (req, res) => {
    const { id } = req.params;
    const todos = await readTodos();
    const newTodos = todos.filter((t) => t.id !== id);
    if (newTodos.length === todos.length)
        return res.status(404).json({ error: "Not found" });
    await writeTodos(newTodos);
    res.status(204).end();
});
// Return an array of dates (YYYY-MM-DD) that have at least one todo.
app.get('/api/todos/dates', async (req, res) => {
    const todos = await readTodos();
    const set = new Set();
    todos.forEach(t => set.add(t.date));
    res.json(Array.from(set));
});
const port = process.env.PORT || 3000;
app.listen(port, () => {
    // eslint-disable-next-line no-console
    console.log(`Server listening on http://localhost:${port}`);
});
