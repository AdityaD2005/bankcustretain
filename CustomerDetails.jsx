import React, { useEffect, useMemo, useState } from "react";
import "./CustomerDetails.css";

const API_URL = "http://localhost:5000";

function CustomerDetails() {
    const [customers, setCustomers] = useState([]);
    const [predictions, setPredictions] = useState([]);

    const [search, setSearch] = useState("");
    const [riskFilter, setRiskFilter] = useState("All");

    const [selectedCustomer, setSelectedCustomer] =
        useState(null);

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const [viewMode, setViewMode] = useState("table");

    // =========================================================
    // LOAD DATA
    // =========================================================

    useEffect(() => {
        loadCustomers();
    }, []);

    async function loadCustomers() {
        setLoading(true);
        setError("");

        try {
            /*
             * Customer records
             */
            const customerResponse = await fetch(
                `${API_URL}/api/customers`
            );

            if (!customerResponse.ok) {
                throw new Error(
                    "Unable to load customer data."
                );
            }

            const customerData =
                await customerResponse.json();

            /*
             * Prediction records
             */
            const predictionResponse = await fetch(
                `${API_URL}/api/predictions`
            );

            if (!predictionResponse.ok) {
                throw new Error(
                    "Unable to load prediction data."
                );
            }

            const predictionData =
                await predictionResponse.json();

            const customerRows =
                Array.isArray(customerData)
                    ? customerData
                    : customerData.customers || [];

            const predictionRows =
                Array.isArray(predictionData)
                    ? predictionData
                    : predictionData.predictions || [];

            setCustomers(customerRows);
            setPredictions(predictionRows);

        } catch (err) {

            console.error(
                "Customer loading error:",
                err
            );

            setError(
                err.message ||
                "Failed to load customer information."
            );

        } finally {
            setLoading(false);
        }
    }

    // =========================================================
    // MERGE CUSTOMER + PREDICTION DATA
    // =========================================================

    const customerRegister = useMemo(() => {

        const predictionMap = new Map();

        predictions.forEach((prediction) => {

            const id = String(
                prediction.customer_id || ""
            ).trim();

            if (id) {
                predictionMap.set(
                    id,
                    prediction
                );
            }
        });

        return customers.map((customer) => {

            const id = String(
                customer.customer_id || ""
            ).trim();

            const prediction =
                predictionMap.get(id) || {};

            return {
                ...customer,

                prediction:
                    prediction.prediction ||
                    "Not analyzed",

                churn_probability:
                    prediction.churn_probability ??
                    null,

                risk_level:
                    prediction.risk_level ||
                    "Unknown",

                recommended_action:
                    prediction.recommended_action ||
                    "Analyze customer to generate a retention recommendation."
            };
        });

    }, [customers, predictions]);

    // =========================================================
    // FILTER
    // =========================================================

    const filteredCustomers = useMemo(() => {

        const searchValue =
            search.trim().toLowerCase();

        return customerRegister.filter(
            (customer) => {

                const id = String(
                    customer.customer_id || ""
                ).toLowerCase();

                const name =
                    `${customer.customer_segment || ""}`
                        .toLowerCase();

                const matchesSearch =
                    !searchValue ||
                    id.includes(searchValue) ||
                    name.includes(searchValue);

                const customerRisk =
                    String(
                        customer.risk_level || ""
                    ).toLowerCase();

                const matchesRisk =
                    riskFilter === "All" ||
                    customerRisk ===
                        riskFilter.toLowerCase();

                return (
                    matchesSearch &&
                    matchesRisk
                );
            }
        );

    }, [
        customerRegister,
        search,
        riskFilter
    ]);

    // =========================================================
    // STATISTICS
    // =========================================================

    const statistics = useMemo(() => {

        const total =
            customerRegister.length;

        const high =
            customerRegister.filter(
                (customer) =>
                    String(
                        customer.risk_level
                    ).toLowerCase() === "high"
            ).length;

        const medium =
            customerRegister.filter(
                (customer) =>
                    String(
                        customer.risk_level
                    ).toLowerCase() === "medium"
            ).length;

        const low =
            customerRegister.filter(
                (customer) =>
                    String(
                        customer.risk_level
                    ).toLowerCase() === "low"
            ).length;

        return {
            total,
            high,
            medium,
            low
        };

    }, [customerRegister]);

    // =========================================================
    // RISK CLASS
    // =========================================================

    function getRiskClass(risk) {

        const value =
            String(risk || "")
                .toLowerCase();

        if (value === "high") {
            return "risk-high";
        }

        if (value === "medium") {
            return "risk-medium";
        }

        if (value === "low") {
            return "risk-low";
        }

        return "risk-unknown";
    }

    // =========================================================
    // PROBABILITY
    // =========================================================

    function formatProbability(value) {

        if (
            value === null ||
            value === undefined ||
            value === ""
        ) {
            return "—";
        }

        const number =
            Number(value);

        if (Number.isNaN(number)) {
            return "—";
        }

        return `${number.toFixed(2)}%`;
    }

    // =========================================================
    // CUSTOMER DETAIL
    // =========================================================

    function openCustomer(customer) {
        setSelectedCustomer(customer);
    }

    function closeCustomer() {
        setSelectedCustomer(null);
    }

    // =========================================================
    // REFRESH
    // =========================================================

    function handleRefresh() {
        loadCustomers();
    }

    // =========================================================
    // LOADING
    // =========================================================

    if (loading) {
        return (
            <div className="customer-page">

                <div className="customer-loading">

                    <div className="loading-spinner" />

                    <h2>
                        Loading Customer Intelligence
                    </h2>

                    <p>
                        Connecting to the BankRetain
                        customer database...
                    </p>

                </div>

            </div>
        );
    }

    // =========================================================
    // PAGE
    // =========================================================

    return (
        <div className="customer-page">

            {/* =================================================
                HEADER
            ================================================= */}

            <div className="customer-header">

                <div>

                    <div className="customer-eyebrow">
                        CUSTOMER INTELLIGENCE
                    </div>

                    <h1>
                        Customer Details
                    </h1>

                    <p>
                        Inspect customer information,
                        churn probability and retention
                        recommendations.
                    </p>

                </div>

                <button
                    className="refresh-button"
                    onClick={handleRefresh}
                >
                    ↻ Refresh Data
                </button>

            </div>

            {/* =================================================
                ERROR
            ================================================= */}

            {error && (
                <div className="customer-error">

                    <span>⚠</span>

                    <div>
                        <strong>
                            Unable to load customer data
                        </strong>

                        <p>
                            {error}
                        </p>
                    </div>

                    <button
                        onClick={handleRefresh}
                    >
                        Retry
                    </button>

                </div>
            )}

            {/* =================================================
                STATISTICS
            ================================================= */}

            <div className="customer-stats">

                <div className="customer-stat-card">

                    <div className="stat-icon purple">
                        ◉
                    </div>

                    <div>
                        <span>
                            TOTAL CUSTOMERS
                        </span>

                        <strong>
                            {statistics.total.toLocaleString()}
                        </strong>
                    </div>

                </div>

                <div className="customer-stat-card">

                    <div className="stat-icon red">
                        !
                    </div>

                    <div>
                        <span>
                            HIGH RISK
                        </span>

                        <strong>
                            {statistics.high.toLocaleString()}
                        </strong>
                    </div>

                </div>

                <div className="customer-stat-card">

                    <div className="stat-icon orange">
                        ◇
                    </div>

                    <div>
                        <span>
                            MEDIUM RISK
                        </span>

                        <strong>
                            {statistics.medium.toLocaleString()}
                        </strong>
                    </div>

                </div>

                <div className="customer-stat-card">

                    <div className="stat-icon green">
                        ✓
                    </div>

                    <div>
                        <span>
                            LOW RISK
                        </span>

                        <strong>
                            {statistics.low.toLocaleString()}
                        </strong>
                    </div>

                </div>

            </div>

            {/* =================================================
                CUSTOMER REGISTER
            ================================================= */}

            <section className="customer-register">

                <div className="register-header">

                    <div>

                        <span className="section-eyebrow">
                            CUSTOMER REGISTER
                        </span>

                        <h2>
                            Customer Portfolio
                        </h2>

                        <p>
                            Search and inspect individual
                            customer profiles.
                        </p>

                    </div>

                    <div className="register-actions">

                        <div className="search-box">

                            <span>
                                ⌕
                            </span>

                            <input
                                type="text"
                                placeholder="Search Customer ID..."
                                value={search}
                                onChange={(e) =>
                                    setSearch(
                                        e.target.value
                                    )
                                }
                            />

                            {search && (
                                <button
                                    onClick={() =>
                                        setSearch("")
                                    }
                                >
                                    ×
                                </button>
                            )}

                        </div>

                        <select
                            value={riskFilter}
                            onChange={(e) =>
                                setRiskFilter(
                                    e.target.value
                                )
                            }
                        >
                            <option value="All">
                                All Risk
                            </option>

                            <option value="High">
                                High Risk
                            </option>

                            <option value="Medium">
                                Medium Risk
                            </option>

                            <option value="Low">
                                Low Risk
                            </option>
                        </select>

                        <div className="view-toggle">

                            <button
                                className={
                                    viewMode === "table"
                                        ? "active"
                                        : ""
                                }
                                onClick={() =>
                                    setViewMode("table")
                                }
                            >
                                ☷
                            </button>

                            <button
                                className={
                                    viewMode === "cards"
                                        ? "active"
                                        : ""
                                }
                                onClick={() =>
                                    setViewMode("cards")
                                }
                            >
                                ▦
                            </button>

                        </div>

                    </div>

                </div>

                {/* =================================================
                    RESULT COUNT
                ================================================= */}

                <div className="result-bar">

                    <span>
                        Showing{" "}
                        <strong>
                            {filteredCustomers.length.toLocaleString()}
                        </strong>{" "}
                        of{" "}
                        <strong>
                            {customerRegister.length.toLocaleString()}
                        </strong>{" "}
                        customers
                    </span>

                    {(search ||
                        riskFilter !== "All") && (
                        <button
                            onClick={() => {
                                setSearch("");
                                setRiskFilter("All");
                            }}
                        >
                            Clear filters
                        </button>
                    )}

                </div>

                {/* =================================================
                    EMPTY
                ================================================= */}

                {filteredCustomers.length === 0 ? (

                    <div className="customer-empty">

                        <div className="empty-icon">
                            ◌
                        </div>

                        <h3>
                            No customers found
                        </h3>

                        <p>
                            Try changing your search
                            or risk filter.
                        </p>

                        <button
                            onClick={() => {
                                setSearch("");
                                setRiskFilter("All");
                            }}
                        >
                            Reset Filters
                        </button>

                    </div>

                ) : viewMode === "table" ? (

                    /* =================================================
                       TABLE
                    ================================================= */

                    <div className="customer-table-wrapper">

                        <table className="customer-table">

                            <thead>

                                <tr>

                                    <th>
                                        CUSTOMER
                                    </th>

                                    <th>
                                        SEGMENT
                                    </th>

                                    <th>
                                        TENURE
                                    </th>

                                    <th>
                                        CREDIT SCORE
                                    </th>

                                    <th>
                                        CHURN PROBABILITY
                                    </th>

                                    <th>
                                        RISK
                                    </th>

                                    <th>
                                        ACTION
                                    </th>

                                </tr>

                            </thead>

                            <tbody>

                                {filteredCustomers.map(
                                    (customer, index) => (

                                        <tr
                                            key={
                                                customer.customer_id ||
                                                index
                                            }
                                            onClick={() =>
                                                openCustomer(
                                                    customer
                                                )
                                            }
                                        >

                                            <td>

                                                <div className="customer-identity">

                                                    <div className="customer-avatar">
                                                        {String(
                                                            customer.customer_id ||
                                                            "C"
                                                        )
                                                            .slice(-2)
                                                            .toUpperCase()}
                                                    </div>

                                                    <div>

                                                        <strong>
                                                            {
                                                                customer.customer_id ||
                                                                "Unknown"
                                                            }
                                                        </strong>

                                                        <small>
                                                            {
                                                                customer.preferred_channel ||
                                                                "Banking customer"
                                                            }
                                                        </small>

                                                    </div>

                                                </div>

                                            </td>

                                            <td>
                                                {
                                                    customer.customer_segment ||
                                                    "—"
                                                }
                                            </td>

                                            <td>
                                                {
                                                    customer.tenure_months ??
                                                    "—"
                                                }{" "}
                                                months
                                            </td>

                                            <td>

                                                <span
                                                    className={
                                                        Number(
                                                            customer.credit_score
                                                        ) >= 750
                                                            ? "credit-good"
                                                            : Number(
                                                                customer.credit_score
                                                            ) >= 650
                                                                ? "credit-medium"
                                                                : "credit-low"
                                                    }
                                                >
                                                    {
                                                        customer.credit_score ??
                                                        "—"
                                                    }
                                                </span>

                                            </td>

                                            <td>

                                                <div className="probability">

                                                    <span>
                                                        {formatProbability(
                                                            customer.churn_probability
                                                        )}
                                                    </span>

                                                    {customer.churn_probability !==
                                                        null && (
                                                            <div className="probability-bar">

                                                                <div
                                                                    style={{
                                                                        width: `${Math.min(
                                                                            Number(
                                                                                customer.churn_probability
                                                                            ) || 0,
                                                                            100
                                                                        )}%`
                                                                    }}
                                                                />

                                                            </div>
                                                        )}

                                                </div>

                                            </td>

                                            <td>

                                                <span
                                                    className={`risk-badge ${getRiskClass(
                                                        customer.risk_level
                                                    )}`}
                                                >

                                                    <span />

                                                    {
                                                        customer.risk_level
                                                    }

                                                </span>

                                            </td>

                                            <td>

                                                <button
                                                    className="view-button"
                                                    onClick={(
                                                        event
                                                    ) => {
                                                        event.stopPropagation();
                                                        openCustomer(
                                                            customer
                                                        );
                                                    }}
                                                >
                                                    View
                                                    →
                                                </button>

                                            </td>

                                        </tr>

                                    )
                                )}

                            </tbody>

                        </table>

                    </div>

                ) : (

                    /* =================================================
                       CARD VIEW
                    ================================================= */

                    <div className="customer-card-grid">

                        {filteredCustomers.map(
                            (customer, index) => (

                                <article
                                    className="customer-profile-card"
                                    key={
                                        customer.customer_id ||
                                        index
                                    }
                                    onClick={() =>
                                        openCustomer(
                                            customer
                                        )
                                    }
                                >

                                    <div className="profile-top">

                                        <div className="customer-avatar large">
                                            {String(
                                                customer.customer_id ||
                                                "C"
                                            )
                                                .slice(-2)
                                                .toUpperCase()}
                                        </div>

                                        <span
                                            className={`risk-badge ${getRiskClass(
                                                customer.risk_level
                                            )}`}
                                        >
                                            <span />
                                            {
                                                customer.risk_level
                                            }
                                        </span>

                                    </div>

                                    <h3>
                                        {
                                            customer.customer_id
                                        }
                                    </h3>

                                    <p>
                                        {
                                            customer.customer_segment ||
                                            "Customer"
                                        }
                                    </p>

                                    <div className="profile-metrics">

                                        <div>
                                            <span>
                                                CHURN
                                            </span>

                                            <strong>
                                                {formatProbability(
                                                    customer.churn_probability
                                                )}
                                            </strong>
                                        </div>

                                        <div>
                                            <span>
                                                CREDIT
                                            </span>

                                            <strong>
                                                {
                                                    customer.credit_score ??
                                                    "—"
                                                }
                                            </strong>
                                        </div>

                                        <div>
                                            <span>
                                                TENURE
                                            </span>

                                            <strong>
                                                {
                                                    customer.tenure_months ??
                                                    "—"
                                                }m
                                            </strong>
                                        </div>

                                    </div>

                                    <button className="profile-view">
                                        Inspect Customer →
                                    </button>

                                </article>

                            )
                        )}

                    </div>

                )}

            </section>

            {/* =================================================
                CUSTOMER DETAIL MODAL
            ================================================= */}

            {selectedCustomer && (

                <div
                    className="customer-modal-overlay"
                    onClick={closeCustomer}
                >

                    <div
                        className="customer-modal"
                        onClick={(event) =>
                            event.stopPropagation()
                        }
                    >

                        <div className="modal-header">

                            <div>

                                <span>
                                    CUSTOMER PROFILE
                                </span>

                                <h2>
                                    {
                                        selectedCustomer.customer_id
                                    }
                                </h2>

                            </div>

                            <button
                                className="modal-close"
                                onClick={closeCustomer}
                            >
                                ×
                            </button>

                        </div>

                        <div className="modal-risk-row">

                            <div>

                                <small>
                                    CHURN PROBABILITY
                                </small>

                                <strong>
                                    {formatProbability(
                                        selectedCustomer.churn_probability
                                    )}
                                </strong>

                            </div>

                            <span
                                className={`risk-badge large-badge ${getRiskClass(
                                    selectedCustomer.risk_level
                                )}`}
                            >
                                <span />
                                {
                                    selectedCustomer.risk_level
                                }
                            </span>

                        </div>

                        <div className="detail-section">

                            <h3>
                                Customer Information
                            </h3>

                            <div className="detail-grid">

                                <DetailItem
                                    label="Customer ID"
                                    value={
                                        selectedCustomer.customer_id
                                    }
                                />

                                <DetailItem
                                    label="Age"
                                    value={
                                        selectedCustomer.age
                                    }
                                />

                                <DetailItem
                                    label="Gender"
                                    value={
                                        selectedCustomer.gender
                                    }
                                />

                                <DetailItem
                                    label="City Tier"
                                    value={
                                        selectedCustomer.city_tier
                                    }
                                />

                                <DetailItem
                                    label="Employment Type"
                                    value={
                                        selectedCustomer.employment_type
                                    }
                                />

                                <DetailItem
                                    label="Customer Segment"
                                    value={
                                        selectedCustomer.customer_segment
                                    }
                                />

                                <DetailItem
                                    label="Tenure"
                                    value={
                                        selectedCustomer.tenure_months
                                            ? `${selectedCustomer.tenure_months} months`
                                            : "—"
                                    }
                                />

                                <DetailItem
                                    label="Monthly Income"
                                    value={
                                        formatMoney(
                                            selectedCustomer.monthly_income
                                        )
                                    }
                                />

                                <DetailItem
                                    label="Account Balance"
                                    value={
                                        formatMoney(
                                            selectedCustomer.account_balance
                                        )
                                    }
                                />

                                <DetailItem
                                    label="Credit Score"
                                    value={
                                        selectedCustomer.credit_score
                                    }
                                />

                                <DetailItem
                                    label="Product Type"
                                    value={
                                        selectedCustomer.product_type
                                    }
                                />

                                <DetailItem
                                    label="Products Used"
                                    value={
                                        selectedCustomer.products_used
                                    }
                                />

                                <DetailItem
                                    label="Preferred Channel"
                                    value={
                                        selectedCustomer.preferred_channel
                                    }
                                />

                                <DetailItem
                                    label="Loyalty Member"
                                    value={
                                        Number(
                                            selectedCustomer.loyalty_member
                                        ) === 1
                                            ? "Yes"
                                            : "No"
                                    }
                                />

                            </div>

                        </div>

                        <div className="detail-section">

                            <h3>
                                Engagement Signals
                            </h3>

                            <div className="detail-grid">

                                <DetailItem
                                    label="Transactions — Last 3M"
                                    value={
                                        selectedCustomer.transactions_last_3m
                                    }
                                />

                                <DetailItem
                                    label="Transactions — Previous 3M"
                                    value={
                                        selectedCustomer.transactions_previous_3m
                                    }
                                />

                                <DetailItem
                                    label="Transaction Change"
                                    value={
                                        formatPercent(
                                            selectedCustomer.transaction_change_pct
                                        )
                                    }
                                />

                                <DetailItem
                                    label="Average Transaction"
                                    value={
                                        formatMoney(
                                            selectedCustomer.avg_transaction_value
                                        )
                                    }
                                />

                                <DetailItem
                                    label="App Usage — Last 3M"
                                    value={
                                        selectedCustomer.app_usage_hours_last_3m
                                            ? `${selectedCustomer.app_usage_hours_last_3m} hrs`
                                            : "—"
                                    }
                                />

                                <DetailItem
                                    label="App Usage Change"
                                    value={
                                        formatPercent(
                                            selectedCustomer.app_usage_change_pct
                                        )
                                    }
                                />

                                <DetailItem
                                    label="Last Login"
                                    value={
                                        selectedCustomer.last_login_days_ago !==
                                        undefined
                                            ? `${selectedCustomer.last_login_days_ago} days ago`
                                            : "—"
                                    }
                                />

                                <DetailItem
                                    label="Support Calls"
                                    value={
                                        selectedCustomer.customer_support_calls
                                    }
                                />

                                <DetailItem
                                    label="Complaints"
                                    value={
                                        selectedCustomer.complaints
                                    }
                                />

                            </div>

                        </div>

                        <div className="recommendation-box">

                            <div className="recommendation-icon">
                                ✦
                            </div>

                            <div>

                                <span>
                                    RECOMMENDED RETENTION ACTION
                                </span>

                                <p>
                                    {
                                        selectedCustomer.recommended_action
                                    }
                                </p>

                            </div>

                        </div>

                        <div className="prediction-box">

                            <span>
                                AI PREDICTION
                            </span>

                            <strong>
                                {
                                    selectedCustomer.prediction
                                }
                            </strong>

                        </div>

                    </div>

                </div>

            )}

        </div>
    );
}

// =============================================================
// DETAIL ITEM
// =============================================================

function DetailItem({ label, value }) {

    return (
        <div className="detail-item">

            <span>
                {label}
            </span>

            <strong>
                {
                    value !== null &&
                    value !== undefined &&
                    value !== ""
                        ? value
                        : "—"
                }
            </strong>

        </div>
    );
}

// =============================================================
// MONEY
// =============================================================

function formatMoney(value) {

    if (
        value === null ||
        value === undefined ||
        value === ""
    ) {
        return "—";
    }

    const number =
        Number(value);

    if (Number.isNaN(number)) {
        return value;
    }

    return new Intl.NumberFormat(
        "en-IN",
        {
            style: "currency",
            currency: "INR",
            maximumFractionDigits: 0
        }
    ).format(number);
}

// =============================================================
// PERCENT
// =============================================================

function formatPercent(value) {

    if (
        value === null ||
        value === undefined ||
        value === ""
    ) {
        return "—";
    }

    const number =
        Number(value);

    if (Number.isNaN(number)) {
        return value;
    }

    return `${number.toFixed(2)}%`;
}

export default CustomerDetails;