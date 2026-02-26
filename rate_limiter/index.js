import express from 'express';
import fs from 'fs';
import officialRouter from './official.js';
import customRouter from './custom.js';

const dashboardHtml = fs.readFileSync(new URL('./dashboard.html', import.meta.url), 'utf8');

const app = express();
app.set('trust proxy', 1);
app.use(express.json());

// Serve the CSS file for the dashboard
app.get('/styles.css', (req, res) => {
  res.type('text/css');
  res.send(fs.readFileSync(new URL('./styles.css', import.meta.url), 'utf8'));
});

/* ---------- Routes & Dashboard ---------- */
app.get('/', (req, res) => {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.send(dashboardHtml);
});

/* ---------- Official limiters (uses express-rate-limit) ---------- */
/* mount routers implemented in separate files */
app.use(officialRouter);
app.use(customRouter);

/* Fallback 404 */
app.use((req, res) => {
  res.status(404).json({ error: 'not found' });
});

const PORT = 3000;
app.listen(PORT, () => {
  console.log(`Listening: http://localhost:${PORT}`);
});
