/**
 * ============================================================================
 * BOOKS CONTROLLER
 * ============================================================================
 *
 * This controller implements full CRUD (Create, Read, Update, Delete) for
 * the book catalogue, plus pagination and full-text search.
 *
 * CRUD OPERATIONS EXPLAINED:
 * --------------------------
 *   C – Create → POST   /api/books       → createBook()
 *   R – Read   → GET    /api/books       → getAllBooks()  (list)
 *              → GET    /api/books/:id   → getBookById()  (single)
 *   U – Update → PUT    /api/books/:id   → updateBook()
 *   D – Delete → DELETE /api/books/:id   → deleteBook()
 *
 * PAGINATION:
 * -----------
 * When there are hundreds of books, we don't want to send them all at once.
 * Pagination splits results into "pages".  The client passes:
 *   ?page=2&limit=10  → "Give me items 11-20"
 *
 * The math:
 *   startIndex = (page - 1) * limit     // (2 - 1) * 10 = 10
 *   endIndex   = startIndex + limit     // 10 + 10 = 20
 *   result.slice(10, 20)                // items at indices 10-19
 *
 * SEARCH:
 * -------
 * The client passes ?search=keyword.  We filter books whose title, author,
 * genre, or ISBN contains the keyword (case-insensitive).
 *
 * IMPORTANT PATTERNS USED:
 *   • `req.params.id` – the :id part of the URL (e.g. /books/3 → id is "3").
 *   • `parseInt(value, 10)` – converts a string to a base-10 integer.
 *   • `Array.find()` – returns the first matching element or undefined.
 *   • `Array.findIndex()` – returns the index, or -1 if not found.
 *   • `Array.splice(index, 1)` – removes 1 element at the given index.
 * ============================================================================
 */

const { books, nextBookId } = require('../models/store');

// ─── GET /api/books ─────────────────────────────────────────
/**
 * List all books with optional pagination and search.
 * This endpoint is PUBLIC – no authentication needed.
 *
 * Query parameters:
 *   ?page=1     – Page number (default: 1)
 *   ?limit=10   – Items per page (default: 10)
 *   ?search=xyz – Filter by title, author, genre, or ISBN
 */
const getAllBooks = (req, res) => {
  // Start with a COPY of the books array so filtering doesn't modify the original.
  // The spread operator `[...books]` creates a shallow copy.
  let result = [...books];

  // ── Search filtering ────────────────────────────────────────
  const { search } = req.query;   // Extract the `search` query parameter
  if (search) {
    const term = search.toLowerCase();   // Case-insensitive comparison
    result = result.filter(
      (b) =>
        b.title.toLowerCase().includes(term) ||
        b.author.toLowerCase().includes(term) ||
        b.genre.toLowerCase().includes(term) ||
        b.isbn.toLowerCase().includes(term)
    );
  }

  // ── Pagination ──────────────────────────────────────────────
  const page = parseInt(req.query.page, 10) || 1;      // Default to page 1
  const limit = parseInt(req.query.limit, 10) || 10;    // Default to 10 items
  const startIndex = (page - 1) * limit;                // Calculate starting position
  const endIndex = startIndex + limit;

  // Array.slice(start, end) returns elements from `start` up to (not including) `end`
  const paginatedBooks = result.slice(startIndex, endIndex);

  // Include pagination metadata so the client knows how many pages there are
  res.json({
    success: true,
    data: paginatedBooks,
    pagination: {
      total: result.length,                              // Total matching books
      page,                                              // Current page
      limit,                                             // Items per page
      totalPages: Math.ceil(result.length / limit),      // Round up: 25 items / 10 = 3 pages
    },
  });
};

// ─── GET /api/books/:id ─────────────────────────────────────
/**
 * Get a single book by its ID.  PUBLIC endpoint.
 *
 * `:id` in the route becomes `req.params.id` (always a string).
 * We must convert it to a number with `parseInt()` to compare with book.id.
 */
const getBookById = (req, res) => {
  const book = books.find((b) => b.id === parseInt(req.params.id, 10));
  if (!book) {
    return res.status(404).json({ success: false, message: 'Book not found.' });
  }
  res.json({ success: true, data: book });
};

// ─── POST /api/books ────────────────────────────────────────
/**
 * Add a new book to the catalogue.
 * Restricted to admin and librarian roles.
 *
 * Checks for duplicate ISBN to enforce data integrity.
 * `availableCopies` starts equal to `totalCopies` (all copies are on the shelf).
 */
const createBook = (req, res) => {
  const { title, author, isbn, publicationYear, genre, totalCopies } = req.body;

  // ISBN must be unique – like a Social Security Number for books
  if (books.find((b) => b.isbn === isbn)) {
    return res.status(409).json({ success: false, message: 'A book with this ISBN already exists.' });
  }

  const newBook = {
    id: nextBookId(),
    title,
    author,
    isbn,
    publicationYear: parseInt(publicationYear, 10),
    genre,
    totalCopies: parseInt(totalCopies, 10),
    availableCopies: parseInt(totalCopies, 10),   // Initially all copies are available
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  books.push(newBook);

  // 201 Created – a new resource was successfully created
  res.status(201).json({ success: true, message: 'Book created successfully.', data: newBook });
};

// ─── PUT /api/books/:id ─────────────────────────────────────
/**
 * Update an existing book (partial update supported).
 * Restricted to admin and librarian roles.
 *
 * SMART LOGIC: If `totalCopies` changes, we recalculate `availableCopies`
 * while preserving the number of currently checked-out copies.
 *
 * Example: Book has 5 total, 2 available → 3 checked out.
 *   Admin increases totalCopies to 8  → availableCopies = 8 - 3 = 5.
 *   Admin decreases totalCopies to 2  → ERROR: can't go below 3 checked out.
 */
const updateBook = (req, res) => {
  // findIndex returns -1 if not found (unlike find which returns undefined)
  const bookIndex = books.findIndex((b) => b.id === parseInt(req.params.id, 10));
  if (bookIndex === -1) {
    return res.status(404).json({ success: false, message: 'Book not found.' });
  }

  // Get a reference to the book object in the array.
  // Changes to `book` directly modify the item in the `books` array.
  const book = books[bookIndex];
  const { title, author, isbn, publicationYear, genre, totalCopies } = req.body;

  // If ISBN is changing, make sure the new ISBN isn't already used
  if (isbn && isbn !== book.isbn && books.find((b) => b.isbn === isbn)) {
    return res.status(409).json({ success: false, message: 'A book with this ISBN already exists.' });
  }

  // If totalCopies is changing, handle the availableCopies math
  if (totalCopies !== undefined) {
    const newTotal = parseInt(totalCopies, 10);
    const checkedOut = book.totalCopies - book.availableCopies;  // How many are currently loaned
    if (newTotal < checkedOut) {
      return res.status(400).json({
        success: false,
        message: `Cannot reduce total copies below the number currently checked out (${checkedOut}).`,
      });
    }
    book.totalCopies = newTotal;
    book.availableCopies = newTotal - checkedOut;
  }

  // Update only the fields that were provided (partial update pattern).
  // `!== undefined` ensures we accept falsy values like 0 or empty string
  // while ignoring truly absent fields.
  if (title !== undefined) book.title = title;
  if (author !== undefined) book.author = author;
  if (isbn !== undefined) book.isbn = isbn;
  if (publicationYear !== undefined) book.publicationYear = parseInt(publicationYear, 10);
  if (genre !== undefined) book.genre = genre;
  book.updatedAt = new Date().toISOString();

  res.json({ success: true, message: 'Book updated successfully.', data: book });
};

// ─── DELETE /api/books/:id ──────────────────────────────────
/**
 * Delete a book from the catalogue.
 * Restricted to admin only.
 *
 * `Array.splice(index, 1)` removes 1 element at the given index and
 * returns an array of removed elements.  We destructure `[deletedBook]`
 * to get the single removed item.
 */
const deleteBook = (req, res) => {
  const bookIndex = books.findIndex((b) => b.id === parseInt(req.params.id, 10));
  if (bookIndex === -1) {
    return res.status(404).json({ success: false, message: 'Book not found.' });
  }

  const [deletedBook] = books.splice(bookIndex, 1);

  res.json({ success: true, message: 'Book deleted successfully.', data: deletedBook });
};

module.exports = { getAllBooks, getBookById, createBook, updateBook, deleteBook };
