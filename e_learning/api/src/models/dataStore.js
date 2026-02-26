/**
 * =============================================================================
 * src/models/dataStore.js — JSON-File Data Store (Core I/O Module)
 * =============================================================================
 *
 * WHAT: This module provides low-level helpers for reading from and writing to
 *       JSON files that live in the /data directory.  Every other model (User,
 *       Course, Lesson …) builds on top of these two functions.
 *
 * WHY:  In a real production app you'd use a database (PostgreSQL, MongoDB …).
 *       For this educational project we use plain JSON files so you can focus
 *       on learning Express, REST, and authentication without also setting up
 *       a database.  The trade-off is that JSON files are slower and don't
 *       support concurrent writes well — but they're easy to inspect and debug.
 *
 * HOW:
 *   • readData(filename)      → reads & parses a JSON file, returns an array.
 *   • writeData(filename, arr)→ serialises the array back to the file.
 *   • initDataDir()           → called once at startup to create /data and
 *                                seed each file with an empty array [].
 *
 *   We use Node's built-in `fs/promises` for async I/O and `path` for
 *   cross-platform file paths.
 *
 * IMPORTANT — Concurrent writes:
 *   If two requests try to write at the exact same time, one write could
 *   overwrite the other ("lost update").  We mitigate this with a simple
 *   per-file lock (a Promise chain).  This is NOT production-grade — a real
 *   database handles this with transactions.  See docs/DATABASE.md for details.
 *
 * Learn more:
 *   fs/promises : https://nodejs.org/api/fs.html#promises-api
 *   path        : https://nodejs.org/api/path.html
 * =============================================================================
 */

const fs   = require('fs/promises');
const path = require('path');

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

/** Absolute path to the /data directory at the project root. */
const DATA_DIR = path.join(__dirname, '..', '..', 'data');

/** The JSON files we need.  initDataDir() will create any that are missing. */
const DATA_FILES = [
  'users.json',
  'courses.json',
  'lessons.json',
  'enrollments.json',
  'progress.json',
];

// ---------------------------------------------------------------------------
// Simple per-file write lock
// ---------------------------------------------------------------------------
// We keep one Promise per file.  Every write "chains" onto the previous one,
// so writes to the same file are serialised (one-at-a-time).
// This prevents the classic "read → modify → write" race condition.
const fileLocks = {};

/**
 * Get (or create) the lock-chain Promise for a given file.
 * @param {string} file - Filename (e.g. "users.json")
 * @returns {Promise}
 */
function getLock(file) {
  if (!fileLocks[file]) fileLocks[file] = Promise.resolve();
  return fileLocks[file];
}

// ---------------------------------------------------------------------------
// Core I/O helpers
// ---------------------------------------------------------------------------

/**
 * Read the contents of a JSON data file and return the parsed array.
 *
 * @param {string} filename - Name of the file inside /data (e.g. "users.json")
 * @returns {Promise<Array>} The parsed array from the file
 *
 * @example
 *   const users = await readData('users.json');
 *   console.log(users); // [ { id: '…', name: 'Alice' }, … ]
 */
async function readData(filename) {
  const filePath = path.join(DATA_DIR, filename);
  try {
    const raw = await fs.readFile(filePath, 'utf-8');
    return JSON.parse(raw);
  } catch (err) {
    // If the file doesn't exist yet (or is empty), return an empty array.
    // This makes start-up more forgiving.
    if (err.code === 'ENOENT') return [];
    throw err;
  }
}

/**
 * Write an array of objects to a JSON data file.
 *
 * Uses a per-file lock so overlapping writes don't corrupt the file.
 *
 * @param {string} filename - Name of the file inside /data
 * @param {Array}  data     - The full array to serialise
 * @returns {Promise<void>}
 *
 * @example
 *   users.push(newUser);
 *   await writeData('users.json', users);
 */
async function writeData(filename, data) {
  const filePath = path.join(DATA_DIR, filename);

  // Chain this write onto the existing lock for this file.
  const previous = getLock(filename);
  const current  = previous.then(() =>
    // JSON.stringify with 2-space indent so the file is human-readable.
    fs.writeFile(filePath, JSON.stringify(data, null, 2), 'utf-8')
  );

  // Update the lock reference — the next writer will chain after `current`.
  fileLocks[filename] = current.catch(() => {});

  // Await the actual write so callers know when it's done.
  return current;
}

// ---------------------------------------------------------------------------
// Initialisation
// ---------------------------------------------------------------------------

/**
 * Ensure the /data directory and all required JSON files exist.
 * Called once during server startup (see server.js).
 *
 * WHY: If the server starts for the first time, there is no /data folder.
 *      Rather than crashing, we create it automatically.  Each file is seeded
 *      with an empty JSON array [] so read operations always get valid JSON.
 *
 * @returns {Promise<void>}
 */
async function initDataDir() {
  // { recursive: true } acts like "mkdir -p" — no error if it already exists.
  await fs.mkdir(DATA_DIR, { recursive: true });

  for (const file of DATA_FILES) {
    const filePath = path.join(DATA_DIR, file);
    try {
      // fs.access throws if the file doesn't exist.
      await fs.access(filePath);
    } catch {
      // File missing → create it with an empty array.
      await fs.writeFile(filePath, '[]', 'utf-8');
      console.log(`  Created data file: data/${file}`);
    }
  }
}

// ---------------------------------------------------------------------------
// Exports
// ---------------------------------------------------------------------------
module.exports = { readData, writeData, initDataDir, DATA_DIR };
