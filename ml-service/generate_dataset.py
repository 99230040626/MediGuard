import numpy as np
import pandas as pd

rng = np.random.default_rng(42)

HOSPITALS = [
    "City General Hospital",
    "Apollo Medical Center",
    "Sunrise Health Clinic",
    "Metro Care Hospital",
    "Green Valley Medical",
]

ROOM_TYPES = ["General", "Private", "ICU"]

ROOM_CHARGE_NORMAL = {"General": (1500, 2500), "Private": (4000, 7000), "ICU": (10000, 20000)}
GOVT_ROOM_RATE = {"General": 1500, "Private": 4000, "ICU": 10000}
GOVT_DOCTOR_FEE = 500
GOVT_TEST_RATE = 400
GOVT_MEDICINE_RATE = 1000


def make_normal_row(pid):
    hospital = rng.choice(HOSPITALS)
    room_type = rng.choice(ROOM_TYPES, p=[0.5, 0.35, 0.15])
    doctor_fee = float(rng.integers(200, 5001))
    lo, hi = ROOM_CHARGE_NORMAL[room_type]
    room_charge = float(rng.integers(lo, hi + 1))
    test_count = int(rng.integers(1, 11))
    test_cost = float(test_count * rng.integers(300, 601))
    medicine_cost = float(rng.integers(500, 5001))
    total_bill = doctor_fee + room_charge + test_cost + medicine_cost
    # slight natural variance (±2%)
    total_bill *= rng.uniform(0.98, 1.02)
    expected_bill = (
        GOVT_DOCTOR_FEE
        + GOVT_ROOM_RATE[room_type]
        + test_count * GOVT_TEST_RATE
        + GOVT_MEDICINE_RATE
    )
    return {
        "patient_id": f"P{pid:04d}",
        "hospital_name": hospital,
        "doctor_fee": round(doctor_fee, 2),
        "room_type": room_type,
        "room_charge": round(room_charge, 2),
        "test_count": test_count,
        "test_cost": round(test_cost, 2),
        "medicine_cost": round(medicine_cost, 2),
        "total_bill": round(total_bill, 2),
        "expected_bill": round(expected_bill, 2),
        "anomaly_label": 0,
    }


def make_fraud_row(pid):
    hospital = rng.choice(HOSPITALS)
    room_type = rng.choice(ROOM_TYPES, p=[0.4, 0.35, 0.25])
    doctor_fee = float(rng.integers(3000, 15001))
    lo, hi = ROOM_CHARGE_NORMAL[room_type]
    room_charge = float(rng.integers(lo, hi + 1)) * rng.uniform(2.0, 3.0)
    test_count = int(rng.integers(5, 16))
    test_cost = float(test_count * rng.integers(1000, 2001))
    medicine_cost = float(rng.integers(10000, 30001))
    raw_sum = doctor_fee + room_charge + test_cost + medicine_cost
    # Fraud: inflate further 10–25%
    total_bill = raw_sum * rng.uniform(1.10, 1.25)
    expected_bill = (
        GOVT_DOCTOR_FEE
        + GOVT_ROOM_RATE[room_type]
        + test_count * GOVT_TEST_RATE
        + GOVT_MEDICINE_RATE
    )
    return {
        "patient_id": f"P{pid:04d}",
        "hospital_name": hospital,
        "doctor_fee": round(doctor_fee, 2),
        "room_type": room_type,
        "room_charge": round(room_charge, 2),
        "test_count": test_count,
        "test_cost": round(test_cost, 2),
        "medicine_cost": round(medicine_cost, 2),
        "total_bill": round(total_bill, 2),
        "expected_bill": round(expected_bill, 2),
        "anomaly_label": 1,
    }


rows = [make_normal_row(i) for i in range(1, 151)]
rows += [make_fraud_row(i) for i in range(151, 201)]

rng.shuffle(rows)

df = pd.DataFrame(rows)
df.to_csv("hospital_billing_dataset.csv", index=False)
print(f"Dataset saved: {len(df)} rows, {df['anomaly_label'].value_counts().to_dict()}")
