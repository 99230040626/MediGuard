from __future__ import annotations

import joblib
import numpy as np
import pandas as pd
from enum import Enum
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel

app = FastAPI(title="MediGuard ML Service", version="1.0.0")

# ── Load artefacts once at startup ────────────────────────────────────────────
try:
    _model = joblib.load("model.pkl")
    _prep = joblib.load("preprocessor.pkl")
except FileNotFoundError as exc:
    raise RuntimeError(
        "model.pkl / preprocessor.pkl not found. Run train.py first."
    ) from exc


# ── Schema ────────────────────────────────────────────────────────────────────
class RoomType(str, Enum):
    GENERAL = "General"
    PRIVATE = "Private"
    ICU = "ICU"


class BillingInput(BaseModel):
    patient_id: str
    hospital_name: str
    doctor_fee: float
    room_type: RoomType
    room_charge: float
    test_count: int
    test_cost: float
    medicine_cost: float
    total_bill: float
    expected_bill: float


class PredictionOutput(BaseModel):
    patient_id: str
    prediction: str         # "Normal" or "Fraud/Overcharged"
    confidence: float       # 0-1
    risk_score: float       # 0-100
    feature_importance: dict[str, float]


# ── Helpers ───────────────────────────────────────────────────────────────────
def _build_feature_row(data: BillingInput) -> pd.DataFrame:
    le: object = _prep["label_encoder"]
    features: list[str] = _prep["features"]

    known_classes = list(le.classes_)
    room_type_value = data.room_type.value if isinstance(data.room_type, RoomType) else data.room_type
    if room_type_value not in known_classes:
        raise HTTPException(
            status_code=422,
            detail=f"Unknown room_type '{room_type_value}'. Valid values: {known_classes}",
        )
    room_enc = le.transform([room_type_value])[0]

    expected_bill_safe = data.expected_bill if data.expected_bill != 0 else 1.0
    test_count_safe = data.test_count if data.test_count != 0 else 1

    row = {
        "doctor_fee": data.doctor_fee,
        "room_type_enc": int(room_enc),
        "room_charge": data.room_charge,
        "test_count": data.test_count,
        "test_cost": data.test_cost,
        "medicine_cost": data.medicine_cost,
        "total_bill": data.total_bill,
        "expected_bill": data.expected_bill,
        "bill_ratio": data.total_bill / expected_bill_safe,
        "cost_per_test": data.test_cost / test_count_safe,
        "overcharge_delta": data.total_bill - data.expected_bill,
    }
    return pd.DataFrame([row], columns=features)


# ── Endpoints ─────────────────────────────────────────────────────────────────
@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/predict", response_model=PredictionOutput)
def predict(data: BillingInput):
    try:
        df_row = _build_feature_row(data)
    except Exception as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc

    scaler = _prep["scaler"]
    features: list[str] = _prep["features"]

    X_scaled = scaler.transform(df_row)
    proba = _model.predict_proba(X_scaled)[0]
    # classes_ order matches training label values (0=Normal, 1=Fraud)
    class_labels = list(_model.classes_)
    fraud_idx = class_labels.index(1)
    normal_idx = class_labels.index(0)
    fraud_prob = float(proba[fraud_idx])
    pred_class = int(class_labels[int(np.argmax(proba))])

    prediction = "Fraud/Overcharged" if pred_class == 1 else "Normal"
    confidence = float(np.max(proba))
    risk_score = round(fraud_prob * 100, 2)

    importances = _model.feature_importances_
    feature_importance = {
        feat: round(float(imp), 6)
        for feat, imp in zip(features, importances)
    }

    return PredictionOutput(
        patient_id=data.patient_id,
        prediction=prediction,
        confidence=round(confidence, 6),
        risk_score=risk_score,
        feature_importance=feature_importance,
    )
