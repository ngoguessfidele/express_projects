const bcrypt = require('bcrypt');
const config = require('../src/config');
const {
  users,
  books,
  patrons,
  loans,
  nextUserId,
  nextBookId,
  nextPatronId,
  nextLoanId,
  seedAdmin,
  saveDataSync,
} = require('../src/models/store');
const { generateMembershipId, calculateDueDate } = require('../src/utils/helpers');

async function seed() {
  console.log('Seeding sample data...');

  // Ensure default admin exists
  await seedAdmin();

  // --- Create sample books ---
  const sampleBooks = [
    { title: 'The Pragmatic Programmer', author: 'Andrew Hunt', isbn: '9780201616224', publicationYear: 1999, genre: 'Programming', totalCopies: 4 },
    { title: "Clean Code", author: 'Robert C. Martin', isbn: '9780132350884', publicationYear: 2008, genre: 'Programming', totalCopies: 3 },
    { title: 'You Don\'t Know JS', author: 'Kyle Simpson', isbn: '9781491904244', publicationYear: 2015, genre: 'Programming', totalCopies: 5 },
    { title: 'Eloquent JavaScript', author: 'Marijn Haverbeke', isbn: '9781593279509', publicationYear: 2018, genre: 'Programming', totalCopies: 2 },
    { title: 'Introduction to Algorithms', author: 'Cormen, Leiserson, Rivest, Stein', isbn: '9780262033848', publicationYear: 2009, genre: 'Computer Science', totalCopies: 2 },
    { title: 'Design Patterns', author: 'Erich Gamma', isbn: '9780201633610', publicationYear: 1994, genre: 'Software Engineering', totalCopies: 1 },
    { title: 'The Hobbit', author: 'J.R.R. Tolkien', isbn: '9780547928227', publicationYear: 1937, genre: 'Fiction', totalCopies: 3 },
    { title: '1984', author: 'George Orwell', isbn: '9780451524935', publicationYear: 1949, genre: 'Fiction', totalCopies: 4 },
  ];

  for (const b of sampleBooks) {
    const now = new Date().toISOString();
    const nb = {
      id: nextBookId(),
      title: b.title,
      author: b.author,
      isbn: b.isbn,
      publicationYear: b.publicationYear,
      genre: b.genre,
      totalCopies: b.totalCopies,
      availableCopies: b.totalCopies,
      createdAt: now,
      updatedAt: now,
    };
    books.push(nb);
  }

  // --- Create sample patrons ---
  const samplePatrons = [
    { name: 'Alice Johnson', email: 'alice@example.com' },
    { name: 'Bob Smith', email: 'bob@example.com' },
    { name: 'Carol Nguyen', email: 'carol@example.com' },
  ];

  for (const p of samplePatrons) {
    const id = nextPatronId();
    const newPatron = {
      id,
      name: p.name,
      email: p.email,
      membershipId: generateMembershipId(id),
      joinDate: new Date().toISOString(),
      active: true,
      userId: null,
    };
    patrons.push(newPatron);
  }

  // --- Create sample member users and link to first two patrons ---
  const memberDefs = [
    { username: 'alice', email: 'alice@site.test', password: 'password1', role: 'member', patronIndex: 0 },
    { username: 'bob', email: 'bob@site.test', password: 'password2', role: 'member', patronIndex: 1 },
    { username: 'librarian', email: 'lib@library.com', password: 'libpass', role: 'librarian', patronIndex: null },
  ];

  for (const m of memberDefs) {
    const hashed = await bcrypt.hash(m.password, config.bcryptSaltRounds);
    const id = nextUserId();
    const u = {
      id,
      username: m.username,
      email: m.email,
      password: hashed,
      role: m.role,
      createdAt: new Date().toISOString(),
    };
    users.push(u);

    if (m.patronIndex !== null) {
      const patron = patrons[m.patronIndex];
      if (patron) patron.userId = id;
    }
  }

  // --- Create a sample active loan: Alice checks out first book ---
  const bookToLoan = books[0];
  const patronToLoan = patrons[0];
  if (bookToLoan && patronToLoan && bookToLoan.availableCopies > 0) {
    const loan = {
      id: nextLoanId(),
      bookId: bookToLoan.id,
      patronId: patronToLoan.id,
      checkoutDate: new Date().toISOString(),
      dueDate: calculateDueDate(config.defaultLoanDurationDays),
      returnDate: null,
      status: 'active',
    };
    loans.push(loan);
    bookToLoan.availableCopies -= 1;
  }

  console.log(`Seed complete: users=${users.length}, books=${books.length}, patrons=${patrons.length}, loans=${loans.length}`);
  console.log('You can now start the server and use the seeded data.');
  // Persist seeded data to disk
  saveDataSync();
}

seed().catch((err) => {
  console.error('Seeding failed:', err);
  process.exit(1);
});
