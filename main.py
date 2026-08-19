from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import pandas as pd
import io
import traceback
import math


# ============================================================
# APPLICATION
# ============================================================

app = FastAPI(
    title="Bank Customer Retention AI",
    description="AI-powered bank customer churn prediction service",
    version="3.0"
)


# ============================================================
# CORS
# ============================================================

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
        "http://127.0.0.1:3000"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ============================================================
# CONSTANTS
# ============================================================

FEATURE_WEIGHTS = {
    "last_login": 20,
    "transaction_change": 18,
    "app_usage_change": 15,
    "complaints": 12,
    "support_calls": 8,
    "tenure": 8,
    "products": 5,
    "loyalty": 4,
    "credit_score": 5,
    "balance_income": 5
}


# ============================================================
# HELPER FUNCTIONS
# ============================================================

def safe_float(value, default=0.0):

    try:

        if value is None:
            return default

        if pd.isna(value):
            return default

        if isinstance(value, str):
            value = value.replace(",", "").strip()

            if value == "":
                return default

        number = float(value)

        if math.isnan(number) or math.isinf(number):
            return default

        return number

    except Exception:
        return default


def clamp(value, minimum=0.0, maximum=100.0):

    return max(minimum, min(maximum, value))


def normalize_decline(value, start=0, worst=-50):

    """
    Converts a decline percentage into 0-100 churn pressure.

    0% or positive       -> 0
    -25%                 -> 50
    -50% or below        -> 100
    """

    value = safe_float(value)

    if value >= start:
        return 0.0

    if value <= worst:
        return 100.0

    return clamp(
        ((start - value) / (start - worst)) * 100
    )


def login_risk(days):

    """
    Recent login = low risk.
    Long absence = higher risk.
    """

    days = safe_float(days)

    if days <= 7:
        return 0.0

    if days >= 90:
        return 100.0

    return clamp(
        ((days - 7) / (90 - 7)) * 100
    )


def complaint_risk(complaints):

    complaints = safe_float(complaints)

    if complaints <= 0:
        return 0.0

    if complaints >= 5:
        return 100.0

    return clamp(
        (complaints / 5) * 100
    )


def support_risk(calls):

    calls = safe_float(calls)

    if calls <= 0:
        return 0.0

    if calls >= 6:
        return 100.0

    return clamp(
        (calls / 6) * 100
    )


def tenure_risk(months):

    months = safe_float(months)

    if months >= 60:
        return 0.0

    if months <= 6:
        return 100.0

    return clamp(
        ((60 - months) / (60 - 6)) * 100
    )


def products_risk(products):

    products = safe_float(products)

    if products >= 4:
        return 0.0

    if products <= 1:
        return 100.0

    return clamp(
        ((4 - products) / 3) * 100
    )


def loyalty_risk(loyalty):

    loyalty = safe_float(loyalty)

    if loyalty >= 1:
        return 0.0

    return 100.0


def credit_risk(score):

    score = safe_float(score)

    if score >= 750:
        return 0.0

    if score <= 550:
        return 100.0

    return clamp(
        ((750 - score) / (750 - 550)) * 100
    )


def balance_income_risk(balance, income):

    balance = safe_float(balance)
    income = safe_float(income)

    if income <= 0:
        return 50.0

    ratio = balance / income

    if ratio >= 5:
        return 0.0

    if ratio <= 0.5:
        return 100.0

    return clamp(
        ((5 - ratio) / (5 - 0.5)) * 100
    )


# ============================================================
# PREDICTION ENGINE
# ============================================================

def calculate_prediction(data):

    tenure = safe_float(
        data.get("tenure_months", 0)
    )

    income = safe_float(
        data.get("monthly_income", 0)
    )

    balance = safe_float(
        data.get("account_balance", 0)
    )

    credit_score = safe_float(
        data.get("credit_score", 0)
    )

    products_used = safe_float(
        data.get("products_used", 0)
    )

    loyalty_member = safe_float(
        data.get("loyalty_member", 0)
    )

    transaction_change = safe_float(
        data.get("transaction_change_pct", 0)
    )

    app_usage_change = safe_float(
        data.get("app_usage_change_pct", 0)
    )

    last_login_days = safe_float(
        data.get("last_login_days_ago", 0)
    )

    complaints = safe_float(
        data.get("complaints", 0)
    )

    support_calls = safe_float(
        data.get("customer_support_calls", 0)
    )


    # --------------------------------------------------------
    # INDIVIDUAL FEATURE RISK
    # --------------------------------------------------------

    login_score = login_risk(
        last_login_days
    )

    transaction_score = normalize_decline(
        transaction_change,
        start=0,
        worst=-50
    )

    app_usage_score = normalize_decline(
        app_usage_change,
        start=0,
        worst=-60
    )

    complaint_score = complaint_risk(
        complaints
    )

    support_score = support_risk(
        support_calls
    )

    tenure_score = tenure_risk(
        tenure
    )

    products_score = products_risk(
        products_used
    )

    loyalty_score = loyalty_risk(
        loyalty_member
    )

    credit_score_risk = credit_risk(
        credit_score
    )

    balance_score = balance_income_risk(
        balance,
        income
    )


    # --------------------------------------------------------
    # WEIGHTED CHURN SCORE
    # --------------------------------------------------------

    weighted_score = (

        login_score
        * FEATURE_WEIGHTS["last_login"]
        / 100

        +

        transaction_score
        * FEATURE_WEIGHTS["transaction_change"]
        / 100

        +

        app_usage_score
        * FEATURE_WEIGHTS["app_usage_change"]
        / 100

        +

        complaint_score
        * FEATURE_WEIGHTS["complaints"]
        / 100

        +

        support_score
        * FEATURE_WEIGHTS["support_calls"]
        / 100

        +

        tenure_score
        * FEATURE_WEIGHTS["tenure"]
        / 100

        +

        products_score
        * FEATURE_WEIGHTS["products"]
        / 100

        +

        loyalty_score
        * FEATURE_WEIGHTS["loyalty"]
        / 100

        +

        credit_score_risk
        * FEATURE_WEIGHTS["credit_score"]
        / 100

        +

        balance_score
        * FEATURE_WEIGHTS["balance_income"]
        / 100
    )


    churn_score = clamp(
        weighted_score
    )


    # --------------------------------------------------------
    # PROBABILITY
    #
    # Smooth conversion so customers do not all get
    # exactly 40%, 60%, etc.
    # --------------------------------------------------------

    probability = (
        100 /
        (
            1 +
            math.exp(
                -(churn_score - 50) / 11
            )
        )
    )


    probability = round(
        clamp(probability, 1, 99),
        2
    )


    # --------------------------------------------------------
    # PREDICTION + RISK
    # --------------------------------------------------------

    if probability >= 70:

        risk = "High"
        prediction = "Likely to Churn"

        action = (
            "Send immediate retention communication, "
            "provide personalized support and offer "
            "a targeted retention benefit."
        )

    elif probability >= 40:

        risk = "Medium"
        prediction = "Likely to Churn"

        action = (
            "Launch personalized engagement, "
            "recommend suitable banking products "
            "and monitor customer activity."
        )

    else:

        risk = "Low"
        prediction = "Likely to Stay"

        action = (
            "Continue loyalty engagement and provide "
            "rewards or relevant product recommendations."
        )


    return {
        "prediction": prediction,
        "churn_probability": probability,
        "risk_level": risk,
        "recommended_action": action,
        "churn_score": round(churn_score, 2)
    }


# ============================================================
# HOME
# ============================================================

@app.get("/")
def home():

    return {
        "success": True,
        "service": "Bank Customer Retention AI",
        "status": "running",
        "version": "3.0"
    }


# ============================================================
# HEALTH
# ============================================================

@app.get("/health")
def health():

    return {
        "success": True,
        "status": "healthy",
        "service": "Bank Customer Retention AI",
        "version": "3.0"
    }


# ============================================================
# CUSTOMER MODEL
# ============================================================

class CustomerData(BaseModel):

    customer_id: str = ""

    age: int = 0
    gender: str = ""
    city_tier: str = ""
    employment_type: str = ""
    customer_segment: str = ""

    tenure_months: float = 0
    monthly_income: float = 0
    account_balance: float = 0
    credit_score: float = 0

    product_type: str = ""
    products_used: float = 0

    preferred_channel: str = ""
    loyalty_member: float = 0

    transactions_last_3m: float = 0
    transactions_previous_3m: float = 0
    transaction_change_pct: float = 0

    avg_transaction_value: float = 0

    app_usage_hours_last_3m: float = 0
    app_usage_hours_previous_3m: float = 0
    app_usage_change_pct: float = 0

    last_login_days_ago: float = 0

    customer_support_calls: float = 0
    complaints: float = 0


# ============================================================
# SINGLE PREDICTION
# ============================================================

@app.post("/predict")
def predict(customer: CustomerData):

    try:

        data = customer.model_dump()

        result = calculate_prediction(
            data
        )

        return {
            "success": True,
            "customer_id": customer.customer_id,
            **result
        }

    except Exception as e:

        print(
            "Prediction error:",
            str(e)
        )

        traceback.print_exc()

        raise HTTPException(
            status_code=500,
            detail=str(e)
        )


# ============================================================
# BULK CSV PREDICTION
# ============================================================

@app.post("/predict-batch")
async def predict_batch(
    file: UploadFile = File(...)
):

    try:

        # ----------------------------------------------------
        # FILE VALIDATION
        # ----------------------------------------------------

        if not file.filename:

            raise HTTPException(
                status_code=400,
                detail="Filename is missing."
            )


        if not file.filename.lower().endswith(".csv"):

            raise HTTPException(
                status_code=400,
                detail="Only CSV files are supported."
            )


        contents = await file.read()


        if not contents:

            raise HTTPException(
                status_code=400,
                detail="Uploaded CSV file is empty."
            )


        # ----------------------------------------------------
        # READ CSV
        # ----------------------------------------------------

        df = pd.read_csv(
            io.BytesIO(contents)
        )


        if df.empty:

            raise HTTPException(
                status_code=400,
                detail="CSV contains no customer records."
            )


        # ----------------------------------------------------
        # NORMALIZE COLUMN NAMES
        # ----------------------------------------------------

        df.columns = [
            str(column)
            .strip()
            .lower()
            for column in df.columns
        ]


        # ----------------------------------------------------
        # CUSTOMER ID VALIDATION
        # ----------------------------------------------------

        customer_column = None

        possible_id_columns = [
            "customer_id",
            "customerid",
            "customer id",
            "id"
        ]


        for column in possible_id_columns:

            if column in df.columns:

                customer_column = column
                break


        if customer_column is None:

            raise HTTPException(
                status_code=400,
                detail=(
                    "CSV does not contain a customer_id column."
                )
            )


        # ----------------------------------------------------
        # RESULTS
        # ----------------------------------------------------

        results = []

        high_risk = 0
        medium_risk = 0
        low_risk = 0

        likely_to_churn = 0
        likely_to_stay = 0


        # ----------------------------------------------------
        # PROCESS CUSTOMERS
        # ----------------------------------------------------

        for index, row in df.iterrows():

            try:

                customer_id = str(
                    row.get(
                        customer_column,
                        f"CUSTOMER-{index + 1}"
                    )
                ).strip()


                # --------------------------------------------
                # Convert pandas row to dictionary
                # --------------------------------------------

                data = row.to_dict()


                # --------------------------------------------
                # Prediction
                # --------------------------------------------

                prediction_result = calculate_prediction(
                    data
                )


                prediction = prediction_result[
                    "prediction"
                ]

                probability = prediction_result[
                    "churn_probability"
                ]

                risk = prediction_result[
                    "risk_level"
                ]

                action = prediction_result[
                    "recommended_action"
                ]

                churn_score = prediction_result[
                    "churn_score"
                ]


                # --------------------------------------------
                # Counters
                # --------------------------------------------

                if risk == "High":

                    high_risk += 1

                elif risk == "Medium":

                    medium_risk += 1

                else:

                    low_risk += 1


                if prediction == "Likely to Churn":

                    likely_to_churn += 1

                else:

                    likely_to_stay += 1


                # --------------------------------------------
                # Result
                # --------------------------------------------

                results.append({

                    "customer_id":
                        customer_id,

                    "prediction":
                        prediction,

                    "churn_probability":
                        probability,

                    "risk_level":
                        risk,

                    "recommended_action":
                        action,

                    "churn_score":
                        churn_score

                })


            except Exception as row_error:

                print(
                    f"Row {index + 1} prediction error:",
                    str(row_error)
                )

                # Continue processing remaining customers
                continue


        # ----------------------------------------------------
        # TOTAL
        # ----------------------------------------------------

        total_customers = len(results)


        if total_customers == 0:

            raise HTTPException(
                status_code=400,
                detail=(
                    "No valid customer records "
                    "could be processed."
                )
            )


        # ----------------------------------------------------
        # RATES
        # ----------------------------------------------------

        churn_rate = round(
            (
                likely_to_churn
                / total_customers
            ) * 100,
            2
        )


        retention_rate = round(
            (
                likely_to_stay
                / total_customers
            ) * 100,
            2
        )


        # ----------------------------------------------------
        # RESPONSE
        # ----------------------------------------------------

        return {

            "success": True,

            "filename":
                file.filename,

            "total_customers":
                total_customers,

            "likely_to_churn":
                likely_to_churn,

            "likely_to_stay":
                likely_to_stay,

            "churn_rate":
                churn_rate,

            "retention_rate":
                retention_rate,

            "high_risk":
                high_risk,

            "medium_risk":
                medium_risk,

            "low_risk":
                low_risk,

            "results":
                results

        }


    except HTTPException:

        raise


    except Exception as e:

        print(
            "Bulk prediction error:",
            str(e)
        )

        traceback.print_exc()

        raise HTTPException(
            status_code=500,
            detail=str(e)
        )