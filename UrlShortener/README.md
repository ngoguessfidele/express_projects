# URL Shortener

A lightweight URL shortener service built with **Express.js** and **Node.js built-in modules only** — no external dependencies beyond Express.

## Setup & Run

```bash
npm install        # installs Express (the only dependency)
node server.js     # starts the server on port 3000
```

Or use the npm scripts:

```bash
npm start          # production
npm run dev        # development with --watch (auto-restart on changes)
```

## API Endpoints

| Method | Path                    | Description                        |
| ------ | ----------------------- | ---------------------------------- |
| GET    | `/`                     | Health check / endpoint list       |
| POST   | `/shorten`              | Shorten a URL                      |
| GET    | `/:shortCode`           | Redirect to the original URL       |
| GET    | `/api/stats/:shortCode` | Get click stats for a short URL    |
| GET    | `/api/urls`             | List all shortened URLs            |

## Testing with curl

### 1. Shorten a URL

```bash
curl -X POST http://localhost:3000/shorten \
  -H "Content-Type: application/json" \
  -d "{\"url\": \"https://www.example.com/some/very/long/path?query=value\"}"
```

Response (201):

```json
{
  "shortCode": "aB3x_Q",
  "shortUrl": "http://localhost:3000/aB3x_Q",
  "originalUrl": "https://www.example.com/some/very/long/path?query=value"
}
```

### 2. Redirect (visit the short URL)

```bash
curl -v http://localhost:3000/aB3x_Q
# → 302 redirect to the original URL

curl -L http://localhost:3000/aB3x_Q
# → follows the redirect
```

### 3. Get stats for a short URL

```bash
curl http://localhost:3000/api/stats/aB3x_Q
```

Response:

```json
{
  "shortCode": "aB3x_Q",
  "shortUrl": "http://localhost:3000/aB3x_Q",
  "originalUrl": "https://www.example.com/some/very/long/path?query=value",
  "createdAt": "2026-02-10T12:00:00.000Z",
  "clicks": 1,
  "lastAccessedAt": "2026-02-10T12:01:00.000Z"
}
```

### 4. List all URLs

```bash
curl http://localhost:3000/api/urls
```

### 5. Error cases

```bash
# Missing URL field
curl -X POST http://localhost:3000/shorten \
  -H "Content-Type: application/json" \
  -d "{}"

# Invalid URL
curl -X POST http://localhost:3000/shorten \
  -H "Content-Type: application/json" \
  -d "{\"url\": \"not-a-url\"}"

# Non-existent short code
curl http://localhost:3000/api/stats/doesntexist
```

## Design Decisions

1. **Node.js `crypto` for short codes** — `crypto.randomBytes()` produces cryptographically random bytes, encoded as base64url (URL-safe, no padding). 6 characters give ~2.8 billion possible codes.

2. **WHATWG `URL` constructor for validation** — The built-in `URL` class validates and normalises URLs. Only `http:` and `https:` schemes are accepted.

3. **File-based persistence with `fs`** — URL mappings are stored in `data/urls.json`. An in-memory cache keeps reads instant, while a promise-based write queue serialises disk writes so concurrent requests never corrupt the file. Writes use a tmp-file + rename pattern for crash safety.

4. **Duplicate detection** — If the same URL is shortened twice, the existing short code is returned instead of creating a duplicate entry.

5. **Zero external dependencies** — Everything beyond Express uses Node.js built-ins (`crypto`, `fs`, `path`, `url`). No database drivers, no validation libraries, no logging frameworks.

## Environment Variables

| Variable | Default                  | Description            |
| -------- | ------------------------ | ---------------------- |
| `PORT`   | `3000`                   | Server listen port     |
| `HOST`   | `http://localhost:3000`  | Base URL for short links |
