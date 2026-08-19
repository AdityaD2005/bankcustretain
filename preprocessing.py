import pandas as pd

TARGET_COLUMN = "Churn"
ID_COLUMN = "Customer_ID"


def load_data(file_path):

    df = pd.read_csv(file_path)

    return df


def prepare_features(df):

    # Remove target and customer ID
    X = df.drop(
        columns=[
            TARGET_COLUMN,
            ID_COLUMN
        ],
        errors="ignore"
    )

    y = df[TARGET_COLUMN]

    # Convert categorical columns
    X = pd.get_dummies(
        X,
        drop_first=False
    )

    return X, y


def preprocess_prediction(
    data,
    feature_names
):

    df = pd.DataFrame([data])

    # Remove ID
    df = df.drop(
        columns=[
            ID_COLUMN
        ],
        errors="ignore"
    )

    # Encode categorical values
    df = pd.get_dummies(
        df,
        drop_first=False
    )

    # Match training columns
    df = df.reindex(
        columns=feature_names,
        fill_value=0
    )

    return df