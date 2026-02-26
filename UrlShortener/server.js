// =============================================================================
//  URL SHORTENER SERVICE
//  Express.js + Node.js Built-ins Only — A Learning Reference
// =============================================================================
//
//  What does this app do?
//  ──────────────────────
//  It takes a long URL like "https://example.com/very/long/path?q=1&page=42"
//  and creates a short alias like "http://localhost:3000/aB3x_Q".
//  When someone visits the short link, they get redirected to the original URL.
//
//  Architecture overview:
//  ──────────────────────
//  ┌──────────┐  POST /shorten   ┌───────────┐  save   ┌────────────┐
//  │  Client  │ ───────────────► │  Express   │ ──────► │  urls.json │
//  │ (curl /  │                  │  Server    │         │  (on disk) │
//  │ browser) │ ◄─────────────── │            │ ◄────── │            │
//  └──────────┘  { shortCode }   └───────────┘  read   └────────────┘
//        │                             │
//        │  GET /:shortCode            │  302 Redirect
//        └─────────────────────────────┘
//
//  Dependency philosophy:
//  ──────────────────────
//  The ONLY npm package used is Express. Everything else — random code
//  generation, URL validation, file storage, logging — uses modules that
//  ship with Node.js itself. This shows how far you can get without
//  pulling in dozens of packages.
//
// =============================================================================

// ─── Module Imports ──────────────────────────────────────────────────────────
//
// require() loads a module. Node.js has a rich set of built-in modules
// (sometimes called "core modules") that you can use without npm install.

const express = require("express");
//  └── The web framework. It handles HTTP requests, routing, middleware, etc.
//      This is the ONLY external (npm) dependency in this entire project.

const crypto = require("crypto");
//  └── Built-in module for cryptographic operations.
//      We use it to generate random, URL-safe short codes.
//      Docs: https://nodejs.org/api/crypto.html

const fs = require("fs");
//  └── Built-in "file system" module. Lets us read/write files.
//      We use fs.promises (the async/await version) to store URL data as JSON.
//      Docs: https://nodejs.org/api/fs.html

const path = require("path");
//  └── Built-in module for working with file and directory paths.
//      Handles cross-platform differences (Windows backslash vs Unix slash).
//      Docs: https://nodejs.org/api/path.html

const { URL } = require("url");
//  └── Built-in WHATWG URL parser. The `URL` class validates and normalises URLs.
//      Example: new URL("https://example.com") → { protocol: "https:", host: "example.com", ... }
//      Docs: https://nodejs.org/api/url.html#the-whatwg-url-api

// ─── Configuration ───────────────────────────────────────────────────────────
//
// These constants control how the app behaves. They use environment variables
// with sensible defaults, following the 12-factor app methodology:
// https://12factor.net/config

const PORT = process.env.PORT || 3000;
//  └── Which port the HTTP server listens on.
//      process.env reads environment variables set in the shell.
//      The || operator provides a fallback value if the variable isn't set.

const HOST = process.env.HOST || `http://localhost:${PORT}`;
//  └── The public-facing base URL. Used to construct full short URLs
//      in API responses (e.g., "http://localhost:3000/aB3x_Q").
//      In production you'd set HOST=https://yourdomain.com

const DATA_DIR = path.join(__dirname, "data");
//  └── __dirname is a Node.js global: the absolute path of the folder
//      containing THIS file. path.join() safely combines path segments.

const DATA_FILE = path.join(DATA_DIR, "urls.json");
//  └── Where we persist all URL mappings. It's a plain JSON file —
//      human-readable, easy to back up, and requires no database setup.

const SHORT_CODE_LENGTH = 6;
//  └── How many characters in each generated short code.
//      6 base64url characters = 64^6 ≈ 68.7 billion possible codes.
//      That's more than enough for a learning project.

// =============================================================================
//  DATA STORE — File-backed JSON with concurrency-safe writes
// =============================================================================
//
//  WHY A CLASS?
//  ────────────
//  We wrap all data operations in a class so that:
//   1. The file path, in-memory cache, and write queue live in one place.
//   2. We can swap this out for a real database later without touching routes.
//   3. It keeps the route handlers clean and focused on HTTP logic.
//
//  HOW IT WORKS:
//  ─────────────
//  ┌─────────────────────────────────────────────────────────┐
//  │                      UrlStore                           │
//  │                                                         │
//  │  this.data (in-memory object)                           │
//  │     │                                                   │
//  │     ├── .get(code)      → instant read from memory      │
//  │     ├── .set(code, val) → update memory + write to disk │
//  │     └── .findByUrl(url) → scan memory for duplicates    │
//  │                                                         │
//  │  this._writeQueue (Promise chain)                       │
//  │     └── ensures only ONE write happens at a time        │
//  └─────────────────────────────────────────────────────────┘
//
//  WHY NOT A DATABASE?
//  ───────────────────
//  For a learning project, a JSON file is transparent — you can open it
//  and see exactly what's stored. It also means zero setup. In production,
//  you'd switch to SQLite, PostgreSQL, Redis, etc.

class UrlStore {
  constructor(filePath) {
    this.filePath = filePath;

    // In-memory cache of all URL mappings.
    // Shape: { "shortCode": { url, createdAt, clicks, lastAccessedAt } }
    // Reads hit this object (fast), writes update it AND flush to disk.
    this.data = {};

    // A Promise chain that serializes write operations.
    //
    // PROBLEM: If two requests arrive at the same time and both call
    //   fs.writeFile(), they could interleave and corrupt the file.
    //
    // SOLUTION: Each write appends to this chain with .then().
    //   Write #2 won't start until Write #1's promise resolves.
    //   This is a simple, dependency-free alternative to file locks.
    this._writeQueue = Promise.resolve();
  }

  /**
   * init() — Call once at startup before handling any requests.
   *
   * 1. Creates the data/ directory if it doesn't exist (mkdir -p equivalent).
   * 2. Tries to read the existing JSON file into memory.
   * 3. If the file doesn't exist yet (first run), creates an empty one.
   */
  async init() {
    // fs.promises.mkdir with { recursive: true } works like `mkdir -p`:
    // it creates all directories in the path and doesn't error if they exist.
    try {
      await fs.promises.mkdir(path.dirname(this.filePath), { recursive: true });
    } catch {
      // directory already exists — that's fine
    }

    try {
      // Read the file as a UTF-8 string, then parse the JSON
      const raw = await fs.promises.readFile(this.filePath, "utf-8");
      this.data = JSON.parse(raw);
      console.log(
        `[store] Loaded ${Object.keys(this.data).length} URL(s) from ${this.filePath}`
      );
    } catch (err) {
      // err.code === "ENOENT" means "Error NO ENTry" — file not found.
      // This is expected on the very first run.
      if (err.code === "ENOENT") {
        this.data = {};
        await this._flush();
        console.log(`[store] Created new data file at ${this.filePath}`);
      } else {
        // Any other error (permissions, corrupt JSON, etc.) is unexpected.
        // Re-throwing will crash the server at startup — better to fail loud
        // than silently serve with no data.
        throw err;
      }
    }
  }

  /**
   * get(shortCode) — Look up a URL entry by its short code.
   *
   * Returns the entry object { url, createdAt, clicks, lastAccessedAt }
   * or undefined if the code doesn't exist.
   *
   * This is an O(1) object property lookup — effectively instant.
   */
  get(shortCode) {
    return this.data[shortCode];
  }

  /**
   * findByUrl(url) — Check if a URL has already been shortened.
   *
   * Scans all entries looking for a matching URL.
   * Returns { shortCode, url, createdAt, ... } or null.
   *
   * This is O(n) where n = number of stored URLs, which is fine for small
   * datasets. For millions of URLs, you'd add a reverse-lookup index.
   *
   * WHY DEDUP? So submitting the same URL twice gives back the same short
   * code instead of creating a duplicate entry.
   */
  findByUrl(url) {
    for (const [code, entry] of Object.entries(this.data)) {
      if (entry.url === url) return { shortCode: code, ...entry };
    }
    return null;
  }

  /**
   * set(shortCode, entry) — Store a new URL mapping.
   *
   * Updates the in-memory cache immediately, then enqueues a disk write.
   * The await ensures the caller knows when the data is safely persisted.
   */
  async set(shortCode, entry) {
    this.data[shortCode] = entry;
    await this._enqueueWrite();
  }

  /**
   * recordClick(shortCode) — Increment the click counter for a URL.
   *
   * Called every time someone visits a short link. Updates both the
   * click count and the "last accessed" timestamp.
   */
  async recordClick(shortCode) {
    if (this.data[shortCode]) {
      this.data[shortCode].clicks += 1;
      this.data[shortCode].lastAccessedAt = new Date().toISOString();
      await this._enqueueWrite();
    }
  }

  /**
   * getAll() — Return a shallow copy of all stored URL mappings.
   *
   * The spread operator { ...this.data } creates a copy so callers
   * can't accidentally mutate our internal state.
   */
  getAll() {
    return { ...this.data };
  }

  // ─── Internal helpers (prefixed with _ by convention) ───────────────────

  /**
   * _enqueueWrite() — Add a write operation to the serialized queue.
   *
   * HOW THE WRITE QUEUE WORKS (step by step):
   *
   *   this._writeQueue = this._writeQueue.then(() => this._flush());
   *
   * 1. this._writeQueue starts as Promise.resolve() (already resolved).
   * 2. First write: .then() fires immediately → _flush() runs.
   * 3. Second write arrives while first is still flushing:
   *      .then() chains onto the PENDING promise → waits for #1 to finish.
   * 4. Result: writes run one at a time, in order, with no file corruption.
   *
   * This is a lightweight alternative to file locks (flock) or a write-ahead
   * log — perfect for a single-process application.
   */
  _enqueueWrite() {
    this._writeQueue = this._writeQueue.then(() => this._flush());
    return this._writeQueue;
  }

  /**
   * _flush() — Write the current in-memory data to the JSON file.
   *
   * ATOMIC WRITE PATTERN:
   *   1. Write to a temporary file (urls.json.tmp)
   *   2. Rename the temp file to the real filename
   *
   * WHY? If the process crashes mid-write, the temp file is corrupt but
   * the original file is untouched. fs.rename() is atomic on most file
   * systems, so you either get the full new content or the old content.
   * You never get a half-written file.
   *
   * JSON.stringify(data, null, 2) formats with 2-space indentation
   * so the file is human-readable when you open it.
   */
  async _flush() {
    const tmp = this.filePath + ".tmp";
    await fs.promises.writeFile(tmp, JSON.stringify(this.data, null, 2), "utf-8");
    await fs.promises.rename(tmp, this.filePath);
  }
}

// =============================================================================
//  HELPER UTILITIES
// =============================================================================

/**
 * generateShortCode(length) — Create a random, URL-safe string.
 *
 * HOW IT WORKS:
 *  1. crypto.randomBytes(6) generates 6 cryptographically random bytes.
 *     Crypto-random means unpredictable — not like Math.random() which
 *     uses a predictable pseudo-random algorithm.
 *
 *  2. .toString("base64url") encodes those bytes as a base64url string.
 *     base64url uses: A-Z, a-z, 0-9, -, _ (all safe in URLs).
 *     Regular base64 uses + and / which need escaping in URLs.
 *
 *  3. .slice(0, length) trims to the desired number of characters.
 *
 *  WHY 6 CHARACTERS?
 *    64 possible characters ^ 6 positions = 68,719,476,736 combinations.
 *    The chance of a collision is tiny, but we still check and retry.
 *
 *  ALTERNATIVE APPROACHES:
 *   - crypto.randomUUID() for full UUIDs (longer but guaranteed unique)
 *   - An incrementing counter (predictable, but also simple)
 *   - A hash of the URL (deterministic, same URL → same code)
 *
 * @param {number} length - Number of characters (default: 6)
 * @returns {string} A random URL-safe string like "aB3x_Q"
 */
function generateShortCode(length = SHORT_CODE_LENGTH) {
  return crypto.randomBytes(6).toString("base64url").slice(0, length);
}

/**
 * validateUrl(input) — Check if a string is a valid HTTP(S) URL.
 *
 * Uses Node's built-in WHATWG URL constructor, which follows the same
 * standard your browser uses to parse URLs.
 *
 * HOW IT WORKS:
 *  1. `new URL(input)` tries to parse the string.
 *     If it's invalid, it throws a TypeError → we catch it and return null.
 *
 *  2. We only accept http: and https: protocols.
 *     This blocks things like `javascript:alert(1)` or `ftp://...`
 *
 *  3. parsed.href returns the normalised form of the URL.
 *     Example: "HTTP://EXAMPLE.COM" → "http://example.com/"
 *     Normalisation ensures that different representations of the same
 *     URL are stored identically (important for deduplication).
 *
 * @param {string} input - The URL string to validate
 * @returns {string|null} The normalised URL, or null if invalid
 */
function validateUrl(input) {
  try {
    const parsed = new URL(input);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    return parsed.href;
  } catch {
    return null;
  }
}

/**
 * requestLogger(req, res, next) — Express middleware that logs every request.
 *
 * WHAT IS MIDDLEWARE?
 *  Middleware functions sit between the incoming request and your route handler.
 *  They can inspect/modify the request, send a response, or pass control
 *  to the next middleware with next().
 *
 *  app.use(requestLogger) tells Express: "Run this function for EVERY request."
 *
 * HOW THIS LOGGER WORKS:
 *  1. When a request arrives, we record the start time.
 *  2. We listen for the "finish" event on the response object —
 *     this fires AFTER Express has sent the full response to the client.
 *  3. In the event handler, we calculate elapsed time and log the details.
 *  4. We call next() to pass control to the actual route handler.
 *
 * This replaces npm packages like "morgan" or "pino" with ~10 lines of code.
 *
 * @param {object} req - Express Request object
 * @param {object} res - Express Response object
 * @param {function} next - Call to pass control to the next middleware
 */
function requestLogger(req, res, next) {
  const start = Date.now();
  res.on("finish", () => {
    const ms = Date.now() - start;
    console.log(
      `[${new Date().toISOString()}] ${req.method} ${req.originalUrl} → ${res.statusCode} (${ms}ms)`
    );
  });
  next();
}

// =============================================================================
// Express Application
// =============================================================================

async function main() {
  const app = express();
  const store = new UrlStore(DATA_FILE);

  // Initialise data file
  await store.init();

  // ---- Middleware ----
  app.use(requestLogger);
  app.use(express.json()); // built-in body parser for JSON
  app.use(express.urlencoded({ extended: false })); // form-encoded support

  // ---- Routes ----

  /**
   * POST /shorten
   * Body: { "url": "https://example.com/long/path" }
   * Response: { "shortCode": "abc123", "shortUrl": "http://localhost:3000/abc123", "originalUrl": "..." }
   *
   * If the exact URL was shortened before, returns the existing code (dedup).
   */
  app.post("/shorten", async (req, res) => {
    try {
      const { url } = req.body || {};

      // --- Validation ---
      if (!url || typeof url !== "string") {
        return res.status(400).json({
          error: "Missing or invalid `url` field. Send JSON: { \"url\": \"https://...\" }",
        });
      }

      const normalised = validateUrl(url.trim());
      if (!normalised) {
        return res.status(400).json({
          error:
            "Invalid URL. Only http:// and https:// URLs are accepted.",
        });
      }

      // --- Dedup: return existing code if URL was already shortened ---
      const existing = store.findByUrl(normalised);
      if (existing) {
        console.log(`[shorten] Duplicate URL → reusing code "${existing.shortCode}"`);
        return res.status(200).json({
          shortCode: existing.shortCode,
          shortUrl: `${HOST}/${existing.shortCode}`,
          originalUrl: normalised,
          isExisting: true,
        });
      }

      // --- Generate a unique short code (retry on collision) ---
      let shortCode;
      let attempts = 0;
      do {
        shortCode = generateShortCode();
        attempts++;
        if (attempts > 10) {
          // Extremely unlikely with 6-char base64url codes
          return res.status(500).json({ error: "Could not generate a unique code. Try again." });
        }
      } while (store.get(shortCode));

      // --- Persist ---
      await store.set(shortCode, {
        url: normalised,
        createdAt: new Date().toISOString(),
        clicks: 0,
        lastAccessedAt: null,
      });

      console.log(`[shorten] Created "${shortCode}" → ${normalised}`);

      return res.status(201).json({
        shortCode,
        shortUrl: `${HOST}/${shortCode}`,
        originalUrl: normalised,
      });
    } catch (err) {
      console.error("[shorten] Unexpected error:", err);
      return res.status(500).json({ error: "Internal server error." });
    }
  });

  /**
   * GET /api/stats/:shortCode
   * Returns usage statistics for a shortened URL.
   */
  app.get("/api/stats/:shortCode", (req, res) => {
    try {
      const { shortCode } = req.params;
      const entry = store.get(shortCode);

      if (!entry) {
        return res.status(404).json({ error: `Short code "${shortCode}" not found.` });
      }

      return res.json({
        shortCode,
        shortUrl: `${HOST}/${shortCode}`,
        originalUrl: entry.url,
        createdAt: entry.createdAt,
        clicks: entry.clicks,
        lastAccessedAt: entry.lastAccessedAt,
      });
    } catch (err) {
      console.error("[stats] Unexpected error:", err);
      return res.status(500).json({ error: "Internal server error." });
    }
  });

  /**
   * GET /api/urls
   * List all shortened URLs (handy for debugging / admin).
   */
  app.get("/api/urls", (_req, res) => {
    const all = store.getAll();
    const urls = Object.entries(all).map(([code, entry]) => ({
      shortCode: code,
      shortUrl: `${HOST}/${code}`,
      originalUrl: entry.url,
      clicks: entry.clicks,
      createdAt: entry.createdAt,
    }));
    return res.json({ count: urls.length, urls });
  });

  /**
   * GET /:shortCode
   * Redirects to the original URL (302 Found).
   * Records a click for stats tracking.
   *
   * This route MUST come after more-specific routes so it doesn't shadow
   * `/shorten`, `/api/stats/*`, etc.
   */
  app.get("/:shortCode", async (req, res) => {
    try {
      const { shortCode } = req.params;
      const entry = store.get(shortCode);

      if (!entry) {
        return res.status(404).json({
          error: `Short code "${shortCode}" not found.`,
        });
      }

      // Record the click asynchronously (don't block the redirect)
      store.recordClick(shortCode).catch((err) =>
        console.error("[redirect] Failed to record click:", err)
      );

      console.log(`[redirect] "${shortCode}" → ${entry.url}`);
      return res.redirect(302, entry.url);
    } catch (err) {
      console.error("[redirect] Unexpected error:", err);
      return res.status(500).json({ error: "Internal server error." });
    }
  });

  // ---- Health check ----
  app.get("/", (_req, res) => {
    res.json({
      service: "URL Shortener",
      status: "running",
      endpoints: {
        shorten: "POST /shorten",
        redirect: "GET /:shortCode",
        stats: "GET /api/stats/:shortCode",
        list: "GET /api/urls",
      },
    });
  });

  // ---- Start server ----
  app.listen(PORT, () => {
    console.log(`\n🚀  URL Shortener running at ${HOST}`);
    console.log(`   Data file: ${DATA_FILE}\n`);
  });
}

// Run
main().catch((err) => {
  console.error("Fatal startup error:", err);
  process.exit(1);
});
