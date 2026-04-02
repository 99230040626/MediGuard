# MedGuard — AI-Powered Hospital Billing Audit System

MedGuard is a hybrid AI healthcare billing audit system that combines government-inspired billing rules with machine learning anomaly detection to ensure transparency, fairness, and fraud detection in hospital billing.

## Features

- 🔐 **JWT Authentication** — Register, login, protected routes
- 🧠 **ML Anomaly Detection** — RandomForestClassifier trained on billing dataset
- ⚙️ **Rule-Based Engine** — Government healthcare billing rules validation
- 📊 **Risk Scoring** — 0–100 score (Safe / Medium / High Risk)
- 📄 **PDF Reports** — Downloadable audit reports
- 🎨 **Modern Dashboard** — Fintech-style React UI with charts

## Project Structure

```
MedGuard/
├── client/          # React + Vite + Tailwind CSS frontend
├── server/          # Node.js + Express + MongoDB backend
├── ml-service/      # Python FastAPI + scikit-learn ML service
└── uploads/         # Uploaded bill files
```

## Tech Stack

| Layer     | Technology                              |
|-----------|-----------------------------------------|
| Frontend  | React 18, Vite, Tailwind CSS, Recharts  |
| Backend   | Node.js, Express, MongoDB, Mongoose     |
| ML        | Python, FastAPI, scikit-learn           |
| Auth      | JWT, bcryptjs                           |
| Reports   | PDFKit                                  |

## Quick Start

### Prerequisites
- Node.js 18+
- Python 3.10+
- MongoDB (local or Atlas)

### 1. ML Service

```bash
cd ml-service
pip install -r requirements.txt
python train.py          # Train model → saves model.pkl + preprocessor.pkl
uvicorn predict:app --port 8000
```

### 2. Backend

```bash
cd server
cp .env.example .env     # Edit with your MongoDB URI and JWT secret
npm install
npm start                # Runs on port 5000
```

### 3. Frontend

```bash
cd client
npm install
npm run dev              # Dev server on port 5173
# or
npm run build            # Production build
```

## Environment Variables (server/.env)

```
PORT=5000
MONGODB_URI=mongodb://localhost:27017/medguard
JWT_SECRET=your_super_secret_jwt_key
ML_SERVICE_URL=http://localhost:8000
NODE_ENV=development
```

## API Endpoints

### Auth
| Method | Endpoint            | Description        |
|--------|---------------------|--------------------|
| POST   | /api/auth/register  | Register new user  |
| POST   | /api/auth/login     | Login, get JWT     |
| GET    | /api/auth/profile   | Get user profile   |

### Bills
| Method | Endpoint               | Description              |
|--------|------------------------|--------------------------|
| POST   | /api/bills/submit      | Submit bill for analysis |
| GET    | /api/bills             | List user bills          |
| GET    | /api/bills/:id         | Get bill details         |
| GET    | /api/bills/:id/report  | Download PDF report      |

## ML Model

- **Dataset**: 200 synthetic billing records (150 normal, 50 fraud)
- **Model**: RandomForestClassifier (200 estimators)
- **Features**: doctor_fee, room_type, room_charge, test_count, test_cost, medicine_cost, total_bill, expected_bill, bill_ratio, cost_per_test, overcharge_delta
- **Output**: prediction, confidence, risk_score (0–100), feature_importance

## Risk Scoring

| Score  | Level       | Color  |
|--------|-------------|--------|
| 0–30   | Safe        | 🟢 Green  |
| 31–70  | Medium Risk | 🟡 Yellow |
| 71–100 | High Risk   | 🔴 Red    |

## Rule Engine

Rules applied to every bill:

1. **DOCTOR_FEE_EXCEEDED** — Doctor fee > ₹8,000
2. **ROOM_CHARGE_EXCEEDED** — Room charge exceeds type ceiling (General ₹3k / Private ₹8k / ICU ₹25k)
3. **TEST_COST_EXCEEDED** — Average cost per test > ₹800
4. **MEDICINE_COST_EXCEEDED** — Medicine cost > ₹8,000
5. **OVERBILLING_DETECTED** — Total bill > 130% of expected bill
6. **DUPLICATE_BILLING_SUSPECTED** — High test count with suspiciously low per-test cost

## License

MIT