const mongoose = require('mongoose');

const ruleEngineFlagSchema = new mongoose.Schema(
  {
    rule: { type: String, required: true },
    severity: {
      type: String,
      enum: ['low', 'medium', 'high'],
      required: true,
    },
    description: { type: String, required: true },
  },
  { _id: false }
);

const mlPredictionSchema = new mongoose.Schema(
  {
    prediction: { type: String },
    confidence: { type: Number },
    riskScore: { type: Number },
    featureImportance: { type: mongoose.Schema.Types.Mixed },
  },
  { _id: false }
);

const billSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  patientId: { type: String, trim: true },
  hospitalName: { type: String, trim: true },

  // Billing line items
  doctorFee: { type: Number, default: 0 },
  roomType: {
    type: String,
    enum: ['General', 'Private', 'ICU'],
    default: 'General',
  },
  roomCharge: { type: Number, default: 0 },
  testCount: { type: Number, default: 0 },
  testCost: { type: Number, default: 0 },
  medicineCost: { type: Number, default: 0 },
  totalBill: { type: Number, default: 0 },
  expectedBill: { type: Number, default: 0 },

  // Optional uploaded file path
  uploadedFile: { type: String },

  // ML service output
  mlPrediction: { type: mlPredictionSchema },

  // Rule-engine output
  ruleEngineFlags: { type: [ruleEngineFlagSchema], default: [] },

  // Aggregated verdict
  finalVerdict: {
    type: String,
    enum: ['Normal', 'Suspicious', 'High Risk'],
    default: 'Normal',
  },
  anomalyDetails: { type: [String], default: [] },

  status: {
    type: String,
    enum: ['pending', 'analyzed'],
    default: 'pending',
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model('Bill', billSchema);
