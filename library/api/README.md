# Library Management System – RESTful API

A comprehensive, production-ready RESTful API for managing a library's books, patrons, loan transactions, and user accounts. Built with **Express.js 5** and secured with **JWT authentication** and **role-based access control (RBAC)**.

---

## Table of Contents

- [Features](#features)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
  - [Prerequisites](#prerequisites)
  - [Installation](#installation)
  - [Environment Variables](#environment-variables)
  - [Running the Server](#running-the-server)
- [Default Admin Account](#default-admin-account)
- [API Reference](#api-reference)
  - [Health Check](#health-check)
  - [Authentication](#authentication)
  - [Books](#books)
  - [Patrons](#patrons)
  - [Loans](#loans)
  - [Users (Admin)](#users-admin)
- [Authentication & Authorization](#authentication--authorization)
  - [Roles & Permissions](#roles--permissions)
  - [Using Tokens](#using-tokens)
- [Business Rules](#business-rules)
- [Error Handling](#error-handling)
- [Security](#security)
- [License](#license)

---

## Features

- **JWT-based authentication** with token blacklisting on logout
- **Role-based access control** — Admin, Librarian, and Member roles
- **Full CRUD** for Books, Patrons, Loans, and Users
- **Pagination & search** on list endpoints
- **Input validation** on all endpoints via `express-validator`
- **Rate limiting** on authentication routes to prevent brute-force attacks
- **Security headers** via `helmet`
- **CORS** support for cross-origin requests
- **Request logging** with method, URL, status code, and response time
- **Business logic enforcement** — overdue checks, availability checks, checkout limits
- **In-memory data store** — zero database setup required

---

## Tech Stack

| Package              | Version | Purpose                          |
| -------------------- | ------- | -------------------------------- |
| express              | ^5.2.1  | Web framework                    |
| bcrypt               | ^5.1.1  | Password hashing                 |
| jsonwebtoken         | ^9.0.2  | JWT generation & verification    |
| dotenv               | ^16.3.1 | Environment variable management  |
| cors                 | ^2.8.5  | Cross-Origin Resource Sharing    |
| express-rate-limit   | ^7.1.5  | Rate limiting middleware         |
| helmet               | ^7.1.0  | HTTP security headers            |
| express-validator    | ^7.0.1  | Request input validation         |
| nodemon (dev)        | ^3.0.2  | Auto-restart during development  |

---

## Project Structure

```
library/
├── server.js                        # Entry point – seeds admin & starts server
├── package.json
├── .env                             # Environment variables (git-ignored)
├── .env.example                     # Template for environment variables
└── src/
    ├── app.js                       # Express app assembly (middleware + routes)
    ├── config/
    │   └── index.js                 # Centralized configuration from env vars
    ├── controllers/
    │   ├── authController.js        # Register, login, logout, get profile
    │   ├── bookController.js        # Book CRUD with search & pagination
    │   ├── loanController.js        # Checkout, return, overdue, loan history
    │   ├── patronController.js      # Patron CRUD with ownership checks
    │   └── userController.js        # Admin-only user management
    ├── middleware/
    │   ├── auth.js                  # JWT verification & token blacklist check
    │   ├── authorize.js             # Role-based authorization factory
    │   ├── errorHandler.js          # 404 handler & global error handler
    │   ├── logger.js                # Request logging (method, URL, status, ms)
    │   ├── validate.js              # Express-validator result checker
    │   └── validators.js            # Validation schemas for all endpoints
    ├── models/
    │   └── store.js                 # In-memory data store & seed logic
    ├── routes/
    │   ├── authRoutes.js            # /api/auth/*
    │   ├── bookRoutes.js            # /api/books/*
    │   ├── loanRoutes.js            # /api/loans/*
    │   ├── patronRoutes.js          # /api/patrons/*
    │   └── userRoutes.js            # /api/users/*
    └── utils/
        ├── helpers.js               # sanitizeUser, membershipId, dueDate calc
        ├── password.js              # hashPassword, comparePassword
        └── token.js                 # generateToken, verifyToken
```

---

## Getting Started

### Prerequisites

- **Node.js** >= 18.x
- **npm** >= 9.x

### Installation

```bash
git clone <repository-url>
cd library
npm install
```

### Environment Variables

Copy the example file and adjust values as needed:

```bash
cp .env.example .env
```

| Variable                     | Default                              | Description                         |
| ---------------------------- | ------------------------------------ | ----------------------------------- |
| `PORT`                       | `3000`                               | Server port                         |
| `NODE_ENV`                   | `development`                        | Environment (`development`/`production`) |
| `JWT_SECRET`                 | *(must set)*                         | Secret key for signing JWTs         |
| `JWT_EXPIRES_IN`             | `24h`                                | Token expiration duration           |
| `CORS_ORIGIN`                | `*`                                  | Allowed CORS origins                |
| `RATE_LIMIT_WINDOW_MS`       | `900000` (15 min)                    | Global rate limit window            |
| `RATE_LIMIT_MAX_REQUESTS`    | `100`                                | Max requests per window (global)    |
| `AUTH_RATE_LIMIT_WINDOW_MS`  | `900000` (15 min)                    | Auth rate limit window              |
| `AUTH_RATE_LIMIT_MAX_REQUESTS`| `10`                                | Max auth attempts per window        |

### Running the Server

```bash
# Production
npm start

# Development (auto-restart on file changes)
npm run dev
```

The server will output:

```
Default admin user seeded (username: admin, password: admin123)

🔷  Library Management API
   Environment : development
   Port        : 3000
   URL         : http://localhost:3000/api/health
```

---

## Default Admin Account

A default admin user is seeded on every server start:

| Field    | Value              |
| -------- | ------------------ |
| Username | `admin`            |
| Email    | `admin@library.com`|
| Password | `admin123`         |
| Role     | `admin`            |

> **Note:** Change these credentials immediately in a production environment.

---

## API Reference

Base URL: `http://localhost:3000`

All request/response bodies use **JSON** (`Content-Type: application/json`).

---

### Health Check

| Method | Endpoint       | Auth | Description          |
| ------ | -------------- | ---- | -------------------- |
| GET    | `/api/health`  | No   | Server health status |

---

### Authentication

| Method | Endpoint             | Auth     | Description                        |
| ------ | -------------------- | -------- | ---------------------------------- |
| POST   | `/api/auth/register` | No       | Register a new user                |
| POST   | `/api/auth/login`    | No       | Login and receive a JWT            |
| POST   | `/api/auth/logout`   | Required | Logout (blacklists current token)  |
| GET    | `/api/auth/me`       | Required | Get current authenticated user     |

#### POST `/api/auth/register`

**Request Body:**

```json
{
  "username": "johndoe",
  "email": "john@example.com",
  "password": "securepass123",
  "role": "member"            // optional – defaults to "member"
}
```

**Response** `201 Created`:

```json
{
  "success": true,
  "message": "User registered successfully.",
  "data": {
    "user": {
      "id": 2,
      "username": "johndoe",
      "email": "john@example.com",
      "role": "member",
      "createdAt": "2026-02-10T06:00:00.000Z"
    },
    "token": "eyJhbGciOiJIUzI1NiIs..."
  }
}
```

#### POST `/api/auth/login`

**Request Body:**

```json
{
  "email": "admin@library.com",
  "password": "admin123"
}
```

**Response** `200 OK`:

```json
{
  "success": true,
  "message": "Login successful.",
  "data": {
    "user": { "id": 1, "username": "admin", "email": "admin@library.com", "role": "admin", "createdAt": "..." },
    "token": "eyJhbGciOiJIUzI1NiIs..."
  }
}
```

---

### Books

| Method | Endpoint          | Auth              | Description                              |
| ------ | ----------------- | ----------------- | ---------------------------------------- |
| GET    | `/api/books`      | No                | List all books (pagination & search)     |
| GET    | `/api/books/:id`  | No                | Get a single book by ID                  |
| POST   | `/api/books`      | Admin / Librarian | Add a new book                           |
| PUT    | `/api/books/:id`  | Admin / Librarian | Update an existing book                  |
| DELETE | `/api/books/:id`  | Admin only        | Delete a book                            |

#### Query Parameters (GET `/api/books`)

| Param    | Type   | Default | Description                                    |
| -------- | ------ | ------- | ---------------------------------------------- |
| `page`   | int    | `1`     | Page number                                    |
| `limit`  | int    | `10`    | Results per page (max 100)                     |
| `search` | string | —       | Search across title, author, genre, and ISBN   |

#### POST `/api/books` – Request Body

```json
{
  "title": "Clean Code",
  "author": "Robert C. Martin",
  "isbn": "9780132350884",
  "publicationYear": 2008,
  "genre": "Software Engineering",
  "totalCopies": 5
}
```

---

### Patrons

| Method | Endpoint            | Auth                          | Description                |
| ------ | ------------------- | ----------------------------- | -------------------------- |
| GET    | `/api/patrons`      | Librarian / Admin             | List all patrons           |
| GET    | `/api/patrons/:id`  | Own profile or Librarian/Admin| Get patron details         |
| POST   | `/api/patrons`      | Librarian / Admin             | Register a new patron      |
| PUT    | `/api/patrons/:id`  | Own profile or Librarian/Admin| Update a patron            |
| DELETE | `/api/patrons/:id`  | Admin only                    | Delete a patron            |

#### POST `/api/patrons` – Request Body

```json
{
  "name": "Jane Doe",
  "email": "jane@example.com",
  "userId": 2               // optional – links patron to a user account
}
```

---

### Loans

| Method | Endpoint                       | Auth                          | Description              |
| ------ | ------------------------------ | ----------------------------- | ------------------------ |
| POST   | `/api/loans/checkout`          | Authenticated                 | Checkout a book          |
| POST   | `/api/loans/return`            | Authenticated                 | Return a book            |
| GET    | `/api/loans`                   | Librarian / Admin             | List all loans           |
| GET    | `/api/loans/overdue`           | Librarian / Admin             | List overdue loans       |
| GET    | `/api/loans/patron/:patronId`  | Own loans or Librarian/Admin  | Patron's loan history    |

#### POST `/api/loans/checkout` – Request Body

```json
{
  "bookId": 1,
  "patronId": 1
}
```

#### POST `/api/loans/return` – Request Body

```json
{
  "loanId": 1
}
```

#### Query Parameters (GET `/api/loans`)

| Param    | Type   | Description                           |
| -------- | ------ | ------------------------------------- |
| `page`   | int    | Page number                           |
| `limit`  | int    | Results per page                      |
| `status` | string | Filter by status (`active`/`returned`)|

---

### Users (Admin)

All user management endpoints require **Admin** role.

| Method | Endpoint          | Description        |
| ------ | ----------------- | ------------------ |
| GET    | `/api/users`      | List all users     |
| GET    | `/api/users/:id`  | Get user details   |
| PUT    | `/api/users/:id`  | Update a user      |
| DELETE | `/api/users/:id`  | Delete a user      |

> Passwords are **never** returned in any API response.

---

## Authentication & Authorization

### Roles & Permissions

| Permission                  | Public | Member | Librarian | Admin |
| --------------------------- | :----: | :----: | :-------: | :---: |
| View books                  | ✅     | ✅     | ✅        | ✅    |
| Manage own loans            | —      | ✅     | ✅        | ✅    |
| View own patron profile     | —      | ✅     | ✅        | ✅    |
| Manage all loans            | —      | —      | ✅        | ✅    |
| Manage all patrons          | —      | —      | ✅        | ✅    |
| Manage books (create/edit)  | —      | —      | ✅        | ✅    |
| Delete books                | —      | —      | —         | ✅    |
| Delete patrons              | —      | —      | —         | ✅    |
| User management             | —      | —      | —         | ✅    |

### Using Tokens

Include the JWT in the `Authorization` header:

```
Authorization: Bearer <your-jwt-token>
```

Tokens expire after **24 hours** by default (configurable via `JWT_EXPIRES_IN`).

---

## Business Rules

The API enforces the following library rules:

1. **Book availability** — Cannot checkout a book with 0 available copies.
2. **Overdue block** — Patrons with overdue books cannot checkout new ones until all overdue items are returned.
3. **Checkout limit** — Each patron can have a maximum of **5** active loans (configurable in `src/config/index.js`).
4. **Duplicate checkout** — A patron cannot checkout the same book twice simultaneously.
5. **Inactive patrons** — Inactive patron accounts cannot checkout books.
6. **Self-deletion prevention** — Admins cannot delete their own user account.
7. **Copy tracking** — Available copies are decremented on checkout and incremented on return.
8. **ISBN uniqueness** — No two books can share the same ISBN.
9. **Loan duration** — Default loan period is **14 days** (configurable).

---

## Error Handling

All errors follow a consistent JSON format:

```json
{
  "success": false,
  "message": "Descriptive error message.",
  "errors": [                            // present only for validation errors
    { "field": "email", "message": "Must be a valid email address." }
  ]
}
```

### HTTP Status Codes

| Code | Meaning               | When Used                                  |
| ---- | --------------------- | ------------------------------------------ |
| 200  | OK                    | Successful read/update                     |
| 201  | Created               | Successful resource creation               |
| 400  | Bad Request           | Validation failure or business rule violation |
| 401  | Unauthorized          | Missing/invalid/expired token              |
| 403  | Forbidden             | Insufficient role permissions              |
| 404  | Not Found             | Resource or route not found                |
| 409  | Conflict              | Duplicate resource (email, ISBN, etc.)     |
| 429  | Too Many Requests     | Rate limit exceeded                        |
| 500  | Internal Server Error | Unexpected server error                    |

---

## Security

- **Password hashing** — bcrypt with 10 salt rounds; passwords never returned in responses
- **JWT tokens** — signed with a configurable secret; 24-hour expiration
- **Token blacklisting** — logout invalidates the token immediately
- **Helmet** — sets secure HTTP headers (X-Content-Type-Options, X-Frame-Options, etc.)
- **CORS** — configurable allowed origins
- **Rate limiting** — global limit + stricter limit on auth endpoints
- **Input validation** — all endpoint inputs validated and sanitized via express-validator

---

## License

ISC
