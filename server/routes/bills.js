const express = require('express');
const multer = require('multer');
const rateLimit = require('express-rate-limit');
const path = require('path');
const router = express.Router();

const {
  submitBill,
  getBills,
  getBillById,
  generateReport,
} = require('../controllers/billController');
const { authenticate } = require('../middleware/auth');

// ── Rate limiter ──────────────────────────────────────────────────────────────
const billsLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many requests, please try again later.' },
});

// ── Multer config for optional file uploads ───────────────────────────────────
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, '../uploads'));
  },
  filename: (req, file, cb) => {
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${unique}${path.extname(file.originalname)}`);
  },
});

const fileFilter = (req, file, cb) => {
  const allowed = /jpeg|jpg|png|pdf/;
  const ext = allowed.test(path.extname(file.originalname).toLowerCase());
  const mime = allowed.test(file.mimetype);
  if (ext && mime) return cb(null, true);
  cb(new Error('Only JPEG, PNG, and PDF files are allowed'));
};

const upload = multer({ storage, fileFilter, limits: { fileSize: 10 * 1024 * 1024 } });

// ── Routes ────────────────────────────────────────────────────────────────────

// POST /api/bills/submit  (protected)
router.post('/submit', billsLimiter, authenticate, upload.single('file'), submitBill);

// GET /api/bills  (protected, paginated)
router.get('/', billsLimiter, authenticate, getBills);

// GET /api/bills/:id  (protected)
router.get('/:id', billsLimiter, authenticate, getBillById);

// GET /api/bills/:id/report  (protected, PDF download)
router.get('/:id/report', billsLimiter, authenticate, generateReport);

module.exports = router;
