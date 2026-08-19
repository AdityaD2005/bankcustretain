import pandas as pd
import matplotlib.pyplot as plt
import seaborn as sns


# ==============================
# 1. LOAD DATA
# ==============================

file_path = "data/WA_Fn-UseC_-Telco-Customer-Churn.csv"

df = pd.read_csv(file_path)

print("Dataset loaded successfully")
print("Shape:", df.shape)


# ==============================
# 2. BASIC INFORMATION
# ==============================

print("\n========== DATA INFORMATION ==========")

print(df.info())


# ==============================
# 3. CHURN DISTRIBUTION
# ==============================

print("\n========== CHURN DISTRIBUTION ==========")

print(df["Churn"].value_counts())

print("\nChurn Percentage:")

print(
    df["Churn"]
    .value_counts(normalize=True)
    .mul(100)
    .round(2)
)


# ==============================
# 4. CHURN BY CONTRACT
# ==============================

print("\n========== CHURN BY CONTRACT ==========")

contract_churn = pd.crosstab(
    df["Contract"],
    df["Churn"],
    normalize="index"
) * 100

print(contract_churn.round(2))


# ==============================
# 5. CHURN BY TENURE
# ==============================

print("\n========== TENURE STATISTICS ==========")

print(
    df.groupby("Churn")["tenure"]
    .mean()
)


# ==============================
# 6. MONTHLY CHARGES
# ==============================

print("\n========== MONTHLY CHARGES ==========")

print(
    df.groupby("Churn")["MonthlyCharges"]
    .mean()
)


# ==============================
# 7. VISUALIZATION
# ==============================

# Churn count
plt.figure(figsize=(7, 5))

sns.countplot(
    data=df,
    x="Churn"
)

plt.title("Customer Churn Distribution")

plt.xlabel("Churn")

plt.ylabel("Number of Customers")

plt.tight_layout()

plt.show()


# ==============================
# 8. CONTRACT VS CHURN
# ==============================

plt.figure(figsize=(8, 5))

sns.countplot(
    data=df,
    x="Contract",
    hue="Churn"
)

plt.title("Churn by Contract Type")

plt.xlabel("Contract Type")

plt.ylabel("Number of Customers")

plt.xticks(rotation=15)

plt.tight_layout()

plt.show()


# ==============================
# 9. TENURE VS CHURN
# ==============================

plt.figure(figsize=(8, 5))

sns.boxplot(
    data=df,
    x="Churn",
    y="tenure"
)

plt.title("Tenure vs Customer Churn")

plt.xlabel("Churn")

plt.ylabel("Tenure (Months)")

plt.tight_layout()

plt.show()


# ==============================
# 10. MONTHLY CHARGES VS CHURN
# ==============================

plt.figure(figsize=(8, 5))

sns.boxplot(
    data=df,
    x="Churn",
    y="MonthlyCharges"
)

plt.title("Monthly Charges vs Customer Churn")

plt.xlabel("Churn")

plt.ylabel("Monthly Charges")

plt.tight_layout()

plt.show()


print("\nEDA completed successfully!")