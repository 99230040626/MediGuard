// Maximum thresholds (in INR / local currency units)
const THRESHOLDS = {
  doctorFee: 8000,
  roomCharge: { General: 3000, Private: 8000, ICU: 25000 },
  costPerTest: 800,
  medicineCost: 8000,
  overbillingRatio: 1.3,
  duplicateTestThreshold: 10, // suspicious if testCount > this while testCost is very low
};

/**
 * Flag if doctor fee exceeds the allowed maximum.
 */
const checkDoctorFee = (fee) => {
  if (fee > THRESHOLDS.doctorFee) {
    return {
      rule: 'DOCTOR_FEE_EXCEEDED',
      severity: 'medium',
      description: `Doctor fee ₹${fee} exceeds the expected maximum of ₹${THRESHOLDS.doctorFee}.`,
    };
  }
  return null;
};

/**
 * Flag if the room charge exceeds the ceiling for the given room type.
 */
const checkRoomCharge = (type, charge) => {
  const max = THRESHOLDS.roomCharge[type] || THRESHOLDS.roomCharge.General;
  if (charge > max) {
    return {
      rule: 'ROOM_CHARGE_EXCEEDED',
      severity: type === 'ICU' ? 'high' : 'medium',
      description: `${type} room charge ₹${charge} exceeds the expected maximum of ₹${max}.`,
    };
  }
  return null;
};

/**
 * Flag if the per-test cost average is unusually high.
 */
const checkTestCost = (count, cost) => {
  if (count <= 0) return null;
  const perTest = cost / count;
  if (perTest > THRESHOLDS.costPerTest) {
    return {
      rule: 'TEST_COST_EXCEEDED',
      severity: 'medium',
      description: `Average test cost ₹${perTest.toFixed(2)} exceeds the expected maximum of ₹${THRESHOLDS.costPerTest} per test.`,
    };
  }
  return null;
};

/**
 * Flag if medicine cost exceeds the allowed maximum.
 */
const checkMedicineCost = (cost) => {
  if (cost > THRESHOLDS.medicineCost) {
    return {
      rule: 'MEDICINE_COST_EXCEEDED',
      severity: 'high',
      description: `Medicine cost ₹${cost} exceeds the expected maximum of ₹${THRESHOLDS.medicineCost}.`,
    };
  }
  return null;
};

/**
 * Flag if the total bill is significantly higher than the expected bill.
 */
const checkOverbilling = (total, expected) => {
  if (expected <= 0) return null;
  if (total > expected * THRESHOLDS.overbillingRatio) {
    const pct = (((total - expected) / expected) * 100).toFixed(1);
    return {
      rule: 'OVERBILLING_DETECTED',
      severity: 'high',
      description: `Total bill ₹${total} is ${pct}% higher than the expected bill of ₹${expected} (threshold: 30%).`,
    };
  }
  return null;
};

/**
 * Flag if the bill shows suspicious test duplication patterns
 * (very high test count with suspiciously low per-test cost, or vice versa).
 */
const checkDuplicateBilling = (bill) => {
  const { testCount, testCost } = bill;
  if (testCount > THRESHOLDS.duplicateTestThreshold && testCost > 0) {
    const perTest = testCost / testCount;
    // Extremely cheap tests at high volume could indicate duplicate line items
    if (perTest < 50) {
      return {
        rule: 'DUPLICATE_BILLING_SUSPECTED',
        severity: 'high',
        description: `${testCount} tests billed at an average of only ₹${perTest.toFixed(2)} each — possible duplicate entries.`,
      };
    }
  }
  return null;
};

/**
 * Run all rules against the provided bill data.
 * @param {object} billData - flat bill fields
 * @returns {{ flags: Array, riskScore: number }}
 */
const runRuleEngine = (billData) => {
  const {
    doctorFee = 0,
    roomType = 'General',
    roomCharge = 0,
    testCount = 0,
    testCost = 0,
    medicineCost = 0,
    totalBill = 0,
    expectedBill = 0,
  } = billData;

  const results = [
    checkDoctorFee(doctorFee),
    checkRoomCharge(roomType, roomCharge),
    checkTestCost(testCount, testCost),
    checkMedicineCost(medicineCost),
    checkOverbilling(totalBill, expectedBill),
    checkDuplicateBilling({ testCount, testCost }),
  ];

  const flags = results.filter(Boolean);

  // Risk score: low=1, medium=2, high=3 — normalised to 0-100
  // Maximum possible: every rule fires at highest severity (3 per rule)
  const severityWeight = { low: 1, medium: 2, high: 3 };
  const maxPossible = results.length * 3;
  const rawScore = flags.reduce(
    (sum, f) => sum + (severityWeight[f.severity] || 1),
    0
  );
  const riskScore = maxPossible > 0 ? Math.min(100, Math.round((rawScore / maxPossible) * 100)) : 0;

  return { flags, riskScore };
};

module.exports = {
  checkDoctorFee,
  checkRoomCharge,
  checkTestCost,
  checkMedicineCost,
  checkOverbilling,
  checkDuplicateBilling,
  runRuleEngine,
};
