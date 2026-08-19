import os
import joblib
import pandas as pd

from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler
from sklearn.ensemble import RandomForestClassifier

from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix,
    roc_auc_score
)

from preprocessing import prepare_features


print("======================================")
print(" BANK CUSTOMER CHURN ML MODEL")
print("======================================")


# =====================================================
# PATHS
# =====================================================

BASE_DIR = os.path.dirname(
    os.path.abspath(__file__)
)

DATA_PATH = os.path.join(
    BASE_DIR,
    "data",
    "bank_customers.csv"
)

MODEL_DIR = os.path.join(
    BASE_DIR,
    "models"
)

os.makedirs(
    MODEL_DIR,
    exist_ok=True
)


# =====================================================
# CHECK DATASET
# =====================================================

if not os.path.exists(DATA_PATH):

    raise FileNotFoundError(
        f"\nBank dataset not found:\n{DATA_PATH}\n\n"
        "Make sure bank_customers.csv is inside "
        "ml-services/data/"
    )


# =====================================================
# LOAD DATA
# =====================================================

print("\nLoading bank dataset...")

df = pd.read_csv(
    DATA_PATH
)

print(
    f"Rows: {len(df)}"
)

print(
    f"Columns: {len(df.columns)}"
)

print(
    f"Null values: {df.isnull().sum().sum()}"
)


# =====================================================
# CHECK TARGET
# =====================================================

if "Churn" not in df.columns:

    raise ValueError(
        "\nERROR: 'Churn' column not found "
        "in the bank dataset."
    )


print("\nChurn distribution:")

print(
    df["Churn"].value_counts()
)


# =====================================================
# PREPARE FEATURES
# =====================================================

print("\nPreparing features...")

X, y = prepare_features(
    df
)

print(
    f"ML features: {X.shape[1]}"
)


# =====================================================
# TRAIN TEST SPLIT
# =====================================================

X_train, X_test, y_train, y_test = train_test_split(

    X,
    y,

    test_size=0.20,

    random_state=42,

    stratify=y
)


print(
    f"\nTraining records: {len(X_train)}"
)

print(
    f"Testing records: {len(X_test)}"
)


# =====================================================
# SCALE
# =====================================================

print("\nScaling features...")

scaler = StandardScaler()

X_train_scaled = scaler.fit_transform(
    X_train
)

X_test_scaled = scaler.transform(
    X_test
)


# =====================================================
# TRAIN RANDOM FOREST
# =====================================================

print("\nTraining Random Forest...")

model = RandomForestClassifier(

    n_estimators=300,

    max_depth=12,

    min_samples_split=5,

    min_samples_leaf=2,

    class_weight="balanced",

    random_state=42,

    n_jobs=-1

)

model.fit(
    X_train_scaled,
    y_train
)


# =====================================================
# PREDICTIONS
# =====================================================

y_pred = model.predict(
    X_test_scaled
)

y_probability = model.predict_proba(
    X_test_scaled
)[:, 1]


# =====================================================
# METRICS
# =====================================================

accuracy = accuracy_score(
    y_test,
    y_pred
)

roc_auc = roc_auc_score(
    y_test,
    y_probability
)


print("\n======================================")
print(" MODEL RESULTS")
print("======================================")

print(
    f"\nAccuracy: {accuracy * 100:.2f}%"
)

print(
    f"ROC-AUC: {roc_auc:.4f}"
)

print("\nClassification Report:")

print(
    classification_report(
        y_test,
        y_pred,
        zero_division=0
    )
)

print("\nConfusion Matrix:")

print(
    confusion_matrix(
        y_test,
        y_pred
    )
)


# =====================================================
# SAVE MODEL
# =====================================================

model_path = os.path.join(
    MODEL_DIR,
    "bank_churn_model.pkl"
)

scaler_path = os.path.join(
    MODEL_DIR,
    "bank_scaler.pkl"
)

features_path = os.path.join(
    MODEL_DIR,
    "bank_features.pkl"
)


joblib.dump(
    model,
    model_path
)

joblib.dump(
    scaler,
    scaler_path
)

joblib.dump(
    list(X.columns),
    features_path
)


# =====================================================
# COMPLETE
# =====================================================

print("\n======================================")
print(" BANK MODEL SAVED SUCCESSFULLY")
print("======================================")

print(
    f"\nModel:\n{model_path}"
)

print(
    f"\nScaler:\n{scaler_path}"
)

print(
    f"\nFeatures:\n{features_path}"
)

print(
    "\nTraining completed successfully."
)