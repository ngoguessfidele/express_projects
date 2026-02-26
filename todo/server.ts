import express from "express";
import path from "path";
import fs from "fs/promises";
import { randomUUID } from "crypto";

interface Todo {
  id: string;
  text: string;
  completed: boolean;
  createdAt: string;
  date: string; // YYYY-MM-DD
}

const app = express();
app.use(express.json());

const DATA_FILE = path.join(__dirname, "..", "data", "todos.json");
const PUBLIC_DIR = path.join(__dirname, "..", "public");

app.use(express.static(PUBLIC_DIR));

async function readTodos(): Promise<Todo[]> {
  try {
    const raw = await fs.readFile(DATA_FILE, "utf-8");
    return JSON.parse(raw) as Todo[];
  } catch (err: any) {
    if (err.code === "ENOENT") {
      await fs.mkdir(path.dirname(DATA_FILE), { recursive: true });
      await fs.writeFile(DATA_FILE, "[]", "utf-8");
      return [];
    }
    throw err;
  }
}

async function writeTodos(todos: Todo[]) {
  await fs.writeFile(DATA_FILE, JSON.stringify(todos, null, 2), "utf-8");
}

app.get("/api/todos", async (req, res) => {
  const { date } = req.query as { date?: string };
  const todos = await readTodos();
  if (date && typeof date === "string") {
    const filtered = todos.filter((t) => t.date === date);
    return res.json(filtered);
  }
  res.json(todos);
});

app.post("/api/todos", async (req, res) => {
  const { text, date } = req.body as { text?: string; date?: string };
  if (!text || typeof text !== "string" || !text.trim()) {
    return res.status(400).json({ error: "Invalid todo text" });
  }
  if (!date || typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return res.status(400).json({ error: "Invalid or missing date (YYYY-MM-DD)" });
  }

  const todos = await readTodos();
  const todo: Todo = {
    id: randomUUID(),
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
  if (idx === -1) return res.status(404).json({ error: "Not found" });
  todos[idx].completed = !todos[idx].completed;
  await writeTodos(todos);
  res.json(todos[idx]);
});

app.delete("/api/todos/:id", async (req, res) => {
  const { id } = req.params;
  const todos = await readTodos();
  const newTodos = todos.filter((t) => t.id !== id);
  if (newTodos.length === todos.length) return res.status(404).json({ error: "Not found" });
  await writeTodos(newTodos);
  res.status(204).end();
});

// Return an array of dates (YYYY-MM-DD) that have at least one todo.
app.get('/api/todos/dates', async (req, res) => {
  const todos = await readTodos();
  const set = new Set<string>();
  todos.forEach(t => set.add(t.date));
  res.json(Array.from(set));
});

const port = process.env.PORT || 3000;
app.listen(port, () => {
  // eslint-disable-next-line no-console
  console.log(`Server listening on http://localhost:${port}`);
});
