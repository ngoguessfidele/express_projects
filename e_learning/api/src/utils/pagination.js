/**
 * =============================================================================
 * src/utils/pagination.js — Pagination Helper
 * =============================================================================
 *
 * WHAT: Provides a reusable function that slices an array into "pages" and
 *       returns the current page together with helpful metadata (total items,
 *       total pages, next/previous page numbers).
 *
 * WHY:  Returning thousands of records in a single response is slow and wastes
 *       bandwidth.  Pagination lets the client request manageable chunks.
 *       Every production API supports it — learning how it works is essential.
 *
 * HOW:
 *   1. The client sends `?page=2&limit=10` in the query string.
 *   2. We parse those values (defaulting to page 1, limit 10).
 *   3. We calculate `startIndex` and `endIndex` and use Array.slice().
 *   4. We return the sliced data plus metadata so the frontend can render
 *      "Page 2 of 5" and Next/Previous buttons.
 *
 * @example
 *   // In a controller:
 *   const result = paginate(allCourses, req.query.page, req.query.limit);
 *   res.json(result);
 *   // → { data: [...10 items...], page: 2, limit: 10, totalItems: 47,
 *   //     totalPages: 5, hasNextPage: true, hasPrevPage: true }
 *
 * =============================================================================
 */

/**
 * Slice an array into a single "page" and return it with pagination metadata.
 *
 * @param {Array}  items       - The full array of records
 * @param {number|string} page - Requested page number (1-based). Defaults to 1.
 * @param {number|string} limit - Items per page. Defaults to 10, max 100.
 * @returns {{ data: Array, page: number, limit: number, totalItems: number,
 *             totalPages: number, hasNextPage: boolean, hasPrevPage: boolean }}
 */
function paginate(items, page, limit) {
  // parseInt handles strings coming from query parameters ("2" → 2).
  // If the value is NaN or missing, we fall back to sensible defaults.
  const currentPage  = Math.max(parseInt(page, 10) || 1, 1);
  const itemsPerPage = Math.min(Math.max(parseInt(limit, 10) || 10, 1), 100);

  const totalItems = items.length;
  const totalPages = Math.ceil(totalItems / itemsPerPage) || 1;

  // Array indices are 0-based, but pages are 1-based.
  // Page 1 → items[0..9], Page 2 → items[10..19], etc.
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex   = startIndex + itemsPerPage;

  return {
    data:        items.slice(startIndex, endIndex),
    page:        currentPage,
    limit:       itemsPerPage,
    totalItems,
    totalPages,
    hasNextPage: currentPage < totalPages,
    hasPrevPage: currentPage > 1,
  };
}

module.exports = paginate;
