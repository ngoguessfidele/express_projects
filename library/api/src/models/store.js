/**
 * ============================================================================
 * IN-MEMORY DATA STORE
 * ============================================================================
 *
 * WHAT IS AN IN-MEMORY STORE?
 * ---------------------------
 * Instead of connecting to a database like PostgreSQL or MongoDB, we keep all
 * data in plain JavaScript arrays.  This is perfect for learning, prototyping,
 * and simple demos because there is zero setup.
 *
 * TRADE-OFF:  All data is lost when the server restarts.  In a real production
 *             app you would replace these arrays with database queries.
 *
 * HOW IDs WORK:
 * -------------
 * Each entity type has its own counter (userIdCounter, bookIdCounter, etc.).
 * Every time we create a new record we call the matching `nextXxxId()` function
 * which returns the current value AND increments it (the ++ postfix operator).
 * This mimics an auto-incrementing primary key in a database.
 *
 * TOKEN BLACKLIST:
 * ----------------
 * When a user logs out, we add their JWT to a `Set`.  On every authenticated
 * request we check "is this token in the set?" – if yes, we reject it.
 * A Set is used instead of an Array because `.has()` is O(1) (constant time).
 *
 * SEED DATA:
 * ----------
 * `seedAdmin()` creates a default admin user so you can log in and start
 * using the API immediately after the first server start.
 * ============================================================================
 */

const fs = require('fs');
const path = require('path');
const bcrypt = require('bcrypt');
const config = require('../config');

// Data directory for JSON persistence
const dataDir = path.resolve(__dirname, '../../data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const usersFile = path.join(dataDir, 'users.json');
const booksFile = path.join(dataDir, 'books.json');
const patronsFile = path.join(dataDir, 'patrons.json');
const loansFile = path.join(dataDir, 'loans.json');
const blacklistedFile = path.join(dataDir, 'blacklistedTokens.json');

const loadJson = (filePath) => {
  try {
    if (!fs.existsSync(filePath)) return [];
    const raw = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(raw);
  } catch (err) {
    console.error('Failed to load', filePath, err);
    return [];
  }
};

const saveJsonSync = (filePath, data) => {
  try {
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
  } catch (err) {
    console.error('Failed to write', filePath, err);
  }
};

// ─── ID Counters ────────────────────────────────────────────
// Each counter starts at 1 and auto-increments with every new record.
// Load persisted data (or default to empty arrays)
const users = loadJson(usersFile);
const books = loadJson(booksFile);
const patrons = loadJson(patronsFile);
const loans = loadJson(loansFile);

// Token blacklist stored as array on disk; convert to Set in memory
const blacklistedTokensArr = loadJson(blacklistedFile);
const blacklistedTokens = new Set(Array.isArray(blacklistedTokensArr) ? blacklistedTokensArr : []);

// ID counters: set to max existing id + 1, or 1 if none
let userIdCounter = (users.reduce((m, u) => Math.max(m, u.id || 0), 0) || 0) + 1;
let bookIdCounter = (books.reduce((m, b) => Math.max(m, b.id || 0), 0) || 0) + 1;
let patronIdCounter = (patrons.reduce((m, p) => Math.max(m, p.id || 0), 0) || 0) + 1;
let loanIdCounter = (loans.reduce((m, l) => Math.max(m, l.id || 0), 0) || 0) + 1;

// Persist current in-memory state to JSON files (synchronous helper)
const saveDataSync = () => {
  saveJsonSync(usersFile, users);
  saveJsonSync(booksFile, books);
  saveJsonSync(patronsFile, patrons);
  saveJsonSync(loansFile, loans);
  // Save blacklisted tokens as array
  saveJsonSync(blacklistedFile, Array.from(blacklistedTokens));
};

// Ensure we save on exit so recent changes persist
const gracefulSave = () => {
  try {
    saveDataSync();
    // allow other handlers to run
  } catch (err) {
    console.error('Error during graceful save:', err);
  }
};

process.once('SIGINT', () => {
  gracefulSave();
  process.exit();
});
process.once('exit', () => {
  gracefulSave();
});

// ─── ID Generator Helpers ───────────────────────────────────
// The `counter++` expression returns the current value THEN increments.
// Example: if userIdCounter is 3, nextUserId() returns 3 and sets it to 4.
const nextUserId = () => userIdCounter++;
const nextBookId = () => bookIdCounter++;
const nextPatronId = () => patronIdCounter++;
const nextLoanId = () => loanIdCounter++;

// ─── Seed Default Admin User ────────────────────────────────
/**
 * Creates the first admin user so the system is usable out of the box.
 *
 * This function is `async` because `bcrypt.hash()` returns a Promise.
 * We `await` it to get the hashed password string before pushing the
 * user object into the array.
 *
 * SECURITY NOTE: In production, you would NOT hard-code credentials.
 *                Use environment variables or a migration script instead.
 */
const seedAdmin = async () => {
  // Do not create duplicate admin if one already exists
  if (users.find((u) => u.username === 'admin' || u.email === 'admin@library.com')) {
    return;
  }

  const hashedPassword = await bcrypt.hash('admin123', config.bcryptSaltRounds);

  users.push({
    id: nextUserId(),
    username: 'admin',
    email: 'admin@library.com',
    password: hashedPassword,
    role: 'admin',
    createdAt: new Date().toISOString(),
  });

  // Persist immediately so admin survives restarts
  saveDataSync();

  console.log('Default admin user seeded (username: admin, password: admin123)');
};

// ─── Export Everything ──────────────────────────────────────
// We export the arrays themselves (by reference), so when a controller
// pushes a new item, every other file that imported the same array
// sees the change immediately.
module.exports = {
  users,
  books,
  patrons,
  loans,
  blacklistedTokens,
  nextUserId,
  nextBookId,
  nextPatronId,
  nextLoanId,
  seedAdmin,
};
