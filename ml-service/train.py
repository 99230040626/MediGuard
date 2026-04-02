import joblib
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import classification_report, accuracy_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import LabelEncoder, StandardScaler

# ── Load ──────────────────────────────────────────────────────────────────────
df = pd.read_csv("hospital_billing_dataset.csv")

# ── Encode room_type ──────────────────────────────────────────────────────────
le = LabelEncoder()
df["room_type_enc"] = le.fit_transform(df["room_type"])

# ── Feature engineering ───────────────────────────────────────────────────────
df["bill_ratio"] = df["total_bill"] / df["expected_bill"].apply(lambda v: v if v != 0 else 1.0)
df["cost_per_test"] = df["test_cost"] / df["test_count"].apply(lambda v: v if v != 0 else 1)
df["overcharge_delta"] = df["total_bill"] - df["expected_bill"]

FEATURES = [
    "doctor_fee",
    "room_type_enc",
    "room_charge",
    "test_count",
    "test_cost",
    "medicine_cost",
    "total_bill",
    "expected_bill",
    "bill_ratio",
    "cost_per_test",
    "overcharge_delta",
]

X = df[FEATURES]
y = df["anomaly_label"]

# ── Train / test split ────────────────────────────────────────────────────────
X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, random_state=42, stratify=y
)

# ── Preprocessor (scaler only — tree models don't need scaling, but kept for
#    consistency with the prediction pipeline) ─────────────────────────────────
scaler = StandardScaler()
X_train_scaled = scaler.fit_transform(X_train)
X_test_scaled = scaler.transform(X_test)

# ── Model ─────────────────────────────────────────────────────────────────────
clf = RandomForestClassifier(
    n_estimators=200,
    max_depth=10,
    min_samples_split=4,
    random_state=42,
    class_weight="balanced",
)
clf.fit(X_train_scaled, y_train)

# ── Evaluate ──────────────────────────────────────────────────────────────────
y_pred = clf.predict(X_test_scaled)
acc = accuracy_score(y_test, y_pred)
print(f"\nAccuracy: {acc:.4f}\n")
print(classification_report(y_test, y_pred, target_names=["Normal", "Fraud/Overcharged"]))

# ── Persist ───────────────────────────────────────────────────────────────────
preprocessor = {
    "scaler": scaler,
    "label_encoder": le,
    "features": FEATURES,
}

joblib.dump(clf, "model.pkl")
joblib.dump(preprocessor, "preprocessor.pkl")
print("Saved model.pkl and preprocessor.pkl")
