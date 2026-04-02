const axios = require('axios');
const PDFDocument = require('pdfkit');
const Bill = require('../models/Bill');
const { runRuleEngine } = require('../utils/ruleEngine');

const ML_SERVICE_URL = process.env.ML_SERVICE_URL || 'http://localhost:8000';

// ── Helpers ───────────────────────────────────────────────────────────────────

/**
 * Derive the final verdict from rule-engine risk score and ML prediction.
 */
const deriveVerdict = (ruleRiskScore, mlPrediction) => {
  const mlRisk = mlPrediction?.riskScore || 0;
  const combined = (ruleRiskScore + mlRisk) / 2;

  if (combined >= 60 || mlPrediction?.prediction === 'High Risk') return 'High Risk';
  if (combined >= 30 || mlPrediction?.prediction === 'Suspicious') return 'Suspicious';
  return 'Normal';
};

/**
 * Collect human-readable anomaly strings from rule flags.
 */
const buildAnomalyDetails = (flags) =>
  flags.map((f) => `[${f.severity.toUpperCase()}] ${f.description}`);

// ── Controllers ───────────────────────────────────────────────────────────────

const submitBill = async (req, res) => {
  try {
    const {
      patientId,
      hospitalName,
      doctorFee = 0,
      roomType = 'General',
      roomCharge = 0,
      testCount = 0,
      testCost = 0,
      medicineCost = 0,
      totalBill = 0,
      expectedBill = 0,
    } = req.body;

    const billData = {
      patientId,
      hospitalName,
      doctorFee: Number(doctorFee),
      roomType,
      roomCharge: Number(roomCharge),
      testCount: Number(testCount),
      testCost: Number(testCost),
      medicineCost: Number(medicineCost),
      totalBill: Number(totalBill),
      expectedBill: Number(expectedBill),
    };

    // 1. Rule engine analysis
    const { flags, riskScore: ruleRiskScore } = runRuleEngine(billData);

    // 2. ML service call (non-blocking fallback on failure)
    let mlPrediction = null;
    try {
      const mlResponse = await axios.post(
        `${ML_SERVICE_URL}/predict`,
        billData,
        { timeout: 10000 }
      );
      mlPrediction = mlResponse.data;
    } catch (mlErr) {
      console.warn('ML service unavailable, proceeding with rule engine only:', mlErr.message);
    }

    // 3. Combine results
    const finalVerdict = deriveVerdict(ruleRiskScore, mlPrediction);
    const anomalyDetails = buildAnomalyDetails(flags);

    // 4. Persist to DB
    const bill = await Bill.create({
      userId: req.user.userId,
      ...billData,
      uploadedFile: req.file ? req.file.path : undefined,
      mlPrediction,
      ruleEngineFlags: flags,
      finalVerdict,
      anomalyDetails,
      status: 'analyzed',
    });

    return res.status(201).json({
      message: 'Bill submitted and analysed successfully',
      bill,
    });
  } catch (err) {
    console.error('submitBill error:', err);
    return res.status(500).json({ message: 'Server error during bill submission' });
  }
};

const getBills = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(100, parseInt(req.query.limit) || 10);
    const skip = (page - 1) * limit;

    const [bills, total] = await Promise.all([
      Bill.find({ userId: req.user.userId })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Bill.countDocuments({ userId: req.user.userId }),
    ]);

    return res.status(200).json({
      bills,
      pagination: {
        total,
        page,
        limit,
        pages: Math.ceil(total / limit),
      },
    });
  } catch (err) {
    console.error('getBills error:', err);
    return res.status(500).json({ message: 'Server error fetching bills' });
  }
};

const getBillById = async (req, res) => {
  try {
    const bill = await Bill.findOne({
      _id: req.params.id,
      userId: req.user.userId,
    });

    if (!bill) {
      return res.status(404).json({ message: 'Bill not found' });
    }

    return res.status(200).json({ bill });
  } catch (err) {
    console.error('getBillById error:', err);
    return res.status(500).json({ message: 'Server error fetching bill' });
  }
};

const generateReport = async (req, res) => {
  try {
    const bill = await Bill.findOne({
      _id: req.params.id,
      userId: req.user.userId,
    }).populate('userId', 'username email');

    if (!bill) {
      return res.status(404).json({ message: 'Bill not found' });
    }

    const doc = new PDFDocument({ margin: 50 });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="medguard-report-${bill._id}.pdf"`
    );
    doc.pipe(res);

    // ── Header ────────────────────────────────────────────────────────────────
    doc
      .fontSize(22)
      .font('Helvetica-Bold')
      .text('MedGuard — Bill Analysis Report', { align: 'center' });
    doc.moveDown(0.5);
    doc
      .fontSize(10)
      .font('Helvetica')
      .text(`Generated: ${new Date().toLocaleString()}`, { align: 'center' });
    doc.moveDown(1);

    // ── Patient / Hospital Info ────────────────────────────────────────────────
    doc.fontSize(14).font('Helvetica-Bold').text('Patient & Hospital Details');
    doc.moveTo(50, doc.y).lineTo(550, doc.y).stroke();
    doc.moveDown(0.4);
    doc.fontSize(11).font('Helvetica');
    doc.text(`Patient ID    : ${bill.patientId || 'N/A'}`);
    doc.text(`Hospital Name : ${bill.hospitalName || 'N/A'}`);
    doc.text(`Report Date   : ${new Date(bill.createdAt).toLocaleDateString()}`);
    doc.moveDown(1);

    // ── Billing Breakdown ─────────────────────────────────────────────────────
    doc.fontSize(14).font('Helvetica-Bold').text('Billing Breakdown');
    doc.moveTo(50, doc.y).lineTo(550, doc.y).stroke();
    doc.moveDown(0.4);
    doc.fontSize(11).font('Helvetica');

    const items = [
      ['Doctor Fee', bill.doctorFee],
      [`Room Charge (${bill.roomType})`, bill.roomCharge],
      [`Test Cost (${bill.testCount} tests)`, bill.testCost],
      ['Medicine Cost', bill.medicineCost],
      ['Total Bill', bill.totalBill],
      ['Expected Bill', bill.expectedBill],
    ];

    items.forEach(([label, value]) => {
      doc.text(`${label.padEnd(30)}: ₹${value}`);
    });
    doc.moveDown(1);

    // ── Verdict ───────────────────────────────────────────────────────────────
    const verdictColor =
      bill.finalVerdict === 'Normal'
        ? '#2e7d32'
        : bill.finalVerdict === 'Suspicious'
        ? '#f57c00'
        : '#c62828';

    doc.fontSize(14).font('Helvetica-Bold').text('Analysis Verdict');
    doc.moveTo(50, doc.y).lineTo(550, doc.y).stroke();
    doc.moveDown(0.4);
    doc
      .fontSize(16)
      .fillColor(verdictColor)
      .font('Helvetica-Bold')
      .text(bill.finalVerdict, { align: 'center' });
    doc.fillColor('#000000');
    doc.moveDown(1);

    // ── Rule Engine Flags ─────────────────────────────────────────────────────
    doc.fontSize(14).font('Helvetica-Bold').text('Rule Engine Findings');
    doc.moveTo(50, doc.y).lineTo(550, doc.y).stroke();
    doc.moveDown(0.4);
    doc.fontSize(11).font('Helvetica');

    if (bill.ruleEngineFlags.length === 0) {
      doc.text('No rule violations detected.');
    } else {
      bill.ruleEngineFlags.forEach((flag) => {
        doc.text(`• [${flag.severity.toUpperCase()}] ${flag.rule}`);
        doc.text(`  ${flag.description}`, { indent: 12 });
      });
    }
    doc.moveDown(1);

    // ── ML Prediction ─────────────────────────────────────────────────────────
    if (bill.mlPrediction) {
      doc.fontSize(14).font('Helvetica-Bold').text('ML Prediction');
      doc.moveTo(50, doc.y).lineTo(550, doc.y).stroke();
      doc.moveDown(0.4);
      doc.fontSize(11).font('Helvetica');
      doc.text(`Prediction  : ${bill.mlPrediction.prediction || 'N/A'}`);
      doc.text(`Confidence  : ${bill.mlPrediction.confidence != null ? (bill.mlPrediction.confidence * 100).toFixed(1) + '%' : 'N/A'}`);
      doc.text(`Risk Score  : ${bill.mlPrediction.riskScore != null ? bill.mlPrediction.riskScore : 'N/A'}`);
      doc.moveDown(1);
    }

    // ── Footer ────────────────────────────────────────────────────────────────
    doc
      .fontSize(9)
      .fillColor('#777777')
      .text(
        'This report was generated automatically by MedGuard. Results are advisory only.',
        50,
        doc.page.height - 60,
        { align: 'center', width: 500 }
      );

    doc.end();
  } catch (err) {
    console.error('generateReport error:', err);
    if (!res.headersSent) {
      return res.status(500).json({ message: 'Server error generating report' });
    }
  }
};

module.exports = { submitBill, getBills, getBillById, generateReport };
