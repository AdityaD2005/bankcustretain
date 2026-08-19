import React, { useEffect, useMemo, useState } from "react";
import "./App.css";
import CustomerDetails from "./CustomerDetails";

const AI_API = "http://127.0.0.1:8000";
const NODE_API = "http://localhost:5000";

const PAGE_LABELS = {
    dashboard: "Dashboard",
    customers: "Customer Details",
    "ai-predictions": "AI Predictions",
    risk: "Risk Analytics",
    retention: "Retention Center",
    dataset: "Dataset Analysis",
    demo: "Product Demo",
    how: "How to Use",
    about: "About"
};

function getPageLabel(page) {
    return PAGE_LABELS[page] || "Dashboard";
}


function App() {
    /*
     * phase controls the entry experience:
     *   "login" -> "intro" -> "app"
     *
     * There is no auth endpoint on the server yet, so this is a
     * client-side gate only (any email/password is accepted).
     * When you add a real /api/login route, swap the fake
     * setTimeout in LoginScreen for a real fetch call and only
     * call onSuccess() once the server confirms the credentials.
     */
    const [phase, setPhase] = useState(() =>
        typeof window !== "undefined" &&
        window.localStorage.getItem("br_authed")
            ? "intro"
            : "login"
    );

    const [page, setPage] = useState("dashboard");
    const [darkMode, setDarkMode] = useState(true);

    function handleLogout() {
        const confirmed = window.confirm("Are you sure you want to logout?");

        if (!confirmed) {
            return;
        }

        window.localStorage.removeItem("br_authed");

        setPage("dashboard");
        setPhase("login");

        setPredictions([]);
        setCustomers([]);
        setAnalysisResult(null);
        setSelectedFile(null);
        setMessage("");
        setError("");
    }

    const [aiOnline, setAiOnline] = useState(false);
    const [nodeOnline, setNodeOnline] = useState(false);

    const [selectedFile, setSelectedFile] = useState(null);
    const [analyzing, setAnalyzing] = useState(false);

    const [analysisResult, setAnalysisResult] = useState(null);
    const [predictions, setPredictions] = useState([]);
    const [customers, setCustomers] = useState([]);

    const [search, setSearch] = useState("");
    const [riskFilter, setRiskFilter] = useState("All");

    const [message, setMessage] = useState("");
    const [error, setError] = useState("");

    const [operationLoading, setOperationLoading] = useState(false);

    useEffect(() => {
        document.body.className = darkMode
            ? "dark-mode"
            : "light-mode";
    }, [darkMode]);

    useEffect(() => {
        checkServers();
        loadDashboardData();
    }, []);

    async function checkServers() {
        try {
            const response = await fetch(`${AI_API}/health`);
            setAiOnline(response.ok);
        } catch {
            setAiOnline(false);
        }

        try {
            const response = await fetch(
                `${NODE_API}/api/health`
            );
            setNodeOnline(response.ok);
        } catch {
            setNodeOnline(false);
        }
    }

    async function loadDashboardData() {
        try {
            const predictionResponse = await fetch(
                `${NODE_API}/api/predictions`
            );

            if (predictionResponse.ok) {
                const predictionData =
                    await predictionResponse.json();

                setPredictions(
                    Array.isArray(predictionData)
                        ? predictionData
                        : Array.isArray(predictionData.predictions)
                            ? predictionData.predictions
                            : []
                );
            }
        } catch {
            console.log("Prediction data unavailable.");
        }

        try {
            const customerResponse = await fetch(
                `${NODE_API}/api/customers`
            );

            if (customerResponse.ok) {
                const customerData =
                    await customerResponse.json();

                setCustomers(
                    Array.isArray(customerData)
                        ? customerData
                        : Array.isArray(customerData.customers)
                            ? customerData.customers
                            : []
                );
            }
        } catch {
            console.log("Customer data unavailable.");
        }
    }

    function showMessage(text) {
        setMessage(text);

        setTimeout(() => {
            setMessage("");
        }, 5000);
    }

    function handleFileChange(event) {
        const file = event.target.files?.[0];

        if (!file) {
            return;
        }

        if (!file.name.toLowerCase().endsWith(".csv")) {
            setError("Please select a CSV file.");
            setSelectedFile(null);
            return;
        }

        setSelectedFile(file);
        setError("");
        setMessage("");
        setAnalysisResult(null);
    }

    async function analyzeDataset() {
        if (!selectedFile) {
            setError("Please select a CSV file first.");
            return;
        }

        setAnalyzing(true);
        setError("");
        setMessage("");

        try {
            const formData = new FormData();

            formData.append("file", selectedFile);

            const response = await fetch(
                `${AI_API}/predict-batch`,
                {
                    method: "POST",
                    body: formData
                }
            );

            if (!response.ok) {
                const text = await response.text();

                throw new Error(
                    `AI server returned ${response.status}: ${text}`
                );
            }

            const data = await response.json();

            if (!data || data.success === false) {
                throw new Error(
                    data.message ||
                    data.detail ||
                    "AI analysis failed."
                );
            }

            setAnalysisResult(data);

            /*
             * Save AI results into MySQL through Node.
             * The Node server first creates bank_customers
             * records so the foreign-key constraint succeeds.
             */

            try {
                const saveResponse = await fetch(
                    `${NODE_API}/api/predictions/import`,
                    {
                        method: "POST",
                        headers: {
                            "Content-Type":
                                "application/json"
                        },
                        body: JSON.stringify({
                            filename:
                                data.filename ||
                                selectedFile.name,

                            results:
                                data.results || []
                        })
                    }
                );

                if (!saveResponse.ok) {
                    const saveText =
                        await saveResponse.text();

                    throw new Error(saveText);
                }

                const saveData =
                    await saveResponse.json();

                console.log(
                    "Predictions saved:",
                    saveData
                );

                await loadDashboardData();

                showMessage(
                    `Successfully analyzed ${data.total_customers} customers and saved the results.`
                );
            } catch (saveError) {
                console.error(
                    "Could not save predictions:",
                    saveError
                );

                showMessage(
                    "AI analysis completed, but results could not be saved to MySQL."
                );
            }

            setPage("ai-predictions");
        } catch (err) {
            console.error(
                "Dataset analysis error:",
                err
            );

            setError(
                err.message ||
                "Failed to connect to AI prediction service."
            );
        } finally {
            setAnalyzing(false);
        }
    }

    async function runRetentionOperation(type) {
        setOperationLoading(true);
        setError("");
        setMessage("");

        let endpoint = "";

        if (type === "high") {
            endpoint =
                `${NODE_API}/api/retention/high-risk`;
        }

        if (type === "medium") {
            endpoint =
                `${NODE_API}/api/retention/medium-risk`;
        }

        if (type === "low") {
            endpoint =
                `${NODE_API}/api/retention/low-risk`;
        }

        try {
            const response = await fetch(
                endpoint,
                {
                    method: "POST",
                    headers: {
                        "Content-Type":
                            "application/json"
                    }
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.error ||
                    data.message ||
                    "Operation failed."
                );
            }

            showMessage(
                data.message ||
                `${data.customers_targeted || 0} customers targeted.`
            );
        } catch (err) {
            setError(
                err.message ||
                "Retention operation failed."
            );
        } finally {
            setOperationLoading(false);
        }
    }

    const currentResults = useMemo(() => {
        let source = [];

        if (analysisResult?.results?.length) {
            source = analysisResult.results;
        } else {
            source = predictions;
        }

        return source.filter((customer) => {
            const id =
                String(
                    customer.customer_id || ""
                ).toLowerCase();

            const matchesSearch =
                id.includes(
                    search.toLowerCase()
                );

            const matchesRisk =
                riskFilter === "All" ||
                String(
                    customer.risk_level || ""
                ).toLowerCase() ===
                    riskFilter.toLowerCase();

            return (
                matchesSearch &&
                matchesRisk
            );
        });
    }, [
        analysisResult,
        predictions,
        search,
        riskFilter
    ]);

    const statistics = useMemo(() => {
        if (analysisResult) {
            return {
                total:
                    analysisResult.total_customers || 0,

                churn:
                    analysisResult.churn_rate || 0,

                high:
                    analysisResult.high_risk || 0,

                medium:
                    analysisResult.medium_risk || 0,

                low:
                    analysisResult.low_risk || 0,

                retention:
                    analysisResult.retention_rate || 0
            };
        }

        const total = predictions.length;

        const high = predictions.filter(
            (x) =>
                String(
                    x.risk_level
                ).toLowerCase() === "high"
        ).length;

        const medium = predictions.filter(
            (x) =>
                String(
                    x.risk_level
                ).toLowerCase() === "medium"
        ).length;

        const low = predictions.filter(
            (x) =>
                String(
                    x.risk_level
                ).toLowerCase() === "low"
        ).length;

        const churn =
            total > 0
                ? ((high + medium) / total) * 100
                : 0;

        const retention =
            total > 0
                ? (low / total) * 100
                : 0;

        return {
            total,
            churn: Number(churn.toFixed(2)),
            high,
            medium,
            low,
            retention: Number(
                retention.toFixed(2)
            )
        };
    }, [analysisResult, predictions]);

    function Dashboard() {
        return (
            <Page
                eyebrow="BANKING INTELLIGENCE"
                title="Customer Retention Intelligence"
                subtitle="AI-powered banking customer churn analytics."
            >
                {!aiOnline && (
                    <Alert
                        text="AI prediction service is offline. Start FastAPI on port 8000."
                        retry={checkServers}
                    />
                )}

                <div className="stats-grid">
                    <StatCard
                        title="Total Customers"
                        value={
                            statistics.total
                        }
                        subtitle="Customers analyzed"
                    />

                    <StatCard
                        title="Churn Rate"
                        value={`${statistics.churn}%`}
                        subtitle="Customers likely to leave"
                    />

                    <StatCard
                        title="High Risk"
                        value={
                            statistics.high
                        }
                        subtitle="Immediate attention"
                        danger
                    />

                    <StatCard
                        title="Retention Rate"
                        value={`${statistics.retention}%`}
                        subtitle="Customers retained"
                    />
                </div>

                <div className="hero-card">
                    <div>
                        <span className="eyebrow">
                            CUSTOMER RETENTION PLATFORM
                        </span>

                        <h2>
                            Turn customer data into
                            retention decisions.
                        </h2>

                        <p>
                            Upload your banking customer
                            dataset, run AI churn analysis,
                            identify risk levels and launch
                            targeted retention operations.
                        </p>

                        <button
                            className="primary-btn"
                            onClick={() =>
                                setPage("dataset")
                            }
                        >
                            ✦ Analyze Customer Dataset
                        </button>
                    </div>

                    <div className="hero-stat">
                        <strong>
                            {statistics.high}
                        </strong>

                        <span>
                            High-risk customers
                        </span>

                        <small>
                            Require immediate retention
                        </small>
                    </div>
                </div>

                <div className="quick-grid">
                    <QuickCard
                        icon="✦"
                        title="AI Predictions"
                        text="View customer-level churn predictions."
                        onClick={() =>
                            setPage(
                                "ai-predictions"
                            )
                        }
                    />

                    <QuickCard
                        icon="◇"
                        title="Risk Analytics"
                        text="Understand your customer risk distribution."
                        onClick={() =>
                            setPage("risk")
                        }
                    />

                    <QuickCard
                        icon="↗"
                        title="Retention Center"
                        text="Convert predictions into retention actions."
                        onClick={() =>
                            setPage(
                                "retention"
                            )
                        }
                    />
                </div>
            </Page>
        );
    }

    function DatasetAnalysis() {
        return (
            <Page
                eyebrow="ENTERPRISE DATA PROCESSING"
                title="Analyze Entire Customer Dataset"
                subtitle="Upload your bank customer CSV and let the AI model analyze every customer."
            >
                <div className="dataset-card">
                    <div className="csv-icon">
                        CSV
                    </div>

                    <h2>
                        Upload Bank Customer Dataset
                    </h2>

                    <p>
                        Select your bank customer CSV
                        for bulk churn analysis.
                    </p>

                    <label className="file-btn">
                        📁 Choose Bank CSV

                        <input
                            type="file"
                            accept=".csv"
                            onChange={
                                handleFileChange
                            }
                        />
                    </label>

                    {selectedFile && (
                        <div className="selected-file">
                            <span>
                                📄
                            </span>

                            <strong>
                                {
                                    selectedFile.name
                                }
                            </strong>

                            <small>
                                {(
                                    selectedFile.size /
                                    1024 /
                                    1024
                                ).toFixed(2)}{" "}
                                MB
                            </small>
                        </div>
                    )}

                    {error && (
                        <div className="error-box">
                            ⚠️ {error}
                        </div>
                    )}

                    {message && (
                        <div className="success-box">
                            ✓ {message}
                        </div>
                    )}

                    <button
                        className="primary-btn analyze-btn"
                        disabled={
                            !selectedFile ||
                            analyzing
                        }
                        onClick={
                            analyzeDataset
                        }
                    >
                        {analyzing
                            ? "⏳ Analyzing Entire Dataset..."
                            : "✦ Analyze Entire Dataset"}
                    </button>

                    {analysisResult && (
                        <AnalysisSummary
                            result={
                                analysisResult
                            }
                        />
                    )}
                </div>
            </Page>
        );
    }

    function AIPredictions() {
        return (
            <Page
                eyebrow="ARTIFICIAL INTELLIGENCE"
                title="AI Predictions"
                subtitle="Customer-level churn predictions generated by the AI engine."
            >
                <div className="summary-grid">
                    <SummaryCard
                        label="Total"
                        value={
                            statistics.total
                        }
                    />

                    <SummaryCard
                        label="High Risk"
                        value={
                            statistics.high
                        }
                        type="high"
                    />

                    <SummaryCard
                        label="Medium Risk"
                        value={
                            statistics.medium
                        }
                        type="medium"
                    />

                    <SummaryCard
                        label="Low Risk"
                        value={
                            statistics.low
                        }
                        type="low"
                    />
                </div>

                <div className="table-card">
                    <div className="table-toolbar">
                        <input
                            value={search}
                            onChange={(e) =>
                                setSearch(
                                    e.target.value
                                )
                            }
                            placeholder="Search Customer ID..."
                        />

                        <select
                            value={
                                riskFilter
                            }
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
                                High
                            </option>

                            <option value="Medium">
                                Medium
                            </option>

                            <option value="Low">
                                Low
                            </option>
                        </select>
                    </div>

                    {currentResults.length === 0 ? (
                        <EmptyState
                            title="No customer predictions available"
                            text="Analyze your CSV dataset to generate AI predictions."
                            button="Analyze Dataset"
                            onClick={() =>
                                setPage(
                                    "dataset"
                                )
                            }
                        />
                    ) : (
                        <div className="table-wrapper">
                            <table>
                                <thead>
                                    <tr>
                                        <th>
                                            Customer ID
                                        </th>

                                        <th>
                                            Prediction
                                        </th>

                                        <th>
                                            Churn Probability
                                        </th>

                                        <th>
                                            Risk
                                        </th>

                                        <th>
                                            Recommended Action
                                        </th>
                                    </tr>
                                </thead>

                                <tbody>
                                    {currentResults.map(
                                        (
                                            customer,
                                            index
                                        ) => (
                                            <tr
                                                key={`${customer.customer_id}-${index}`}
                                            >
                                                <td>
                                                    <strong>
                                                        {
                                                            customer.customer_id
                                                        }
                                                    </strong>
                                                </td>

                                                <td>
                                                    {
                                                        customer.prediction
                                                    }
                                                </td>

                                                <td>
                                                    {
                                                        customer.churn_probability
                                                    }
                                                    %
                                                </td>

                                                <td>
                                                    <RiskBadge
                                                        risk={
                                                            customer.risk_level
                                                        }
                                                    />
                                                </td>

                                                <td>
                                                    {
                                                        customer.recommended_action
                                                    }
                                                </td>
                                            </tr>
                                        )
                                    )}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </Page>
        );
    }

    function Customers() {
        return <CustomerDetails />;
    }

    function RiskAnalytics() {
        return (
            <Page
                eyebrow="RISK MANAGEMENT"
                title="Risk Analytics"
                subtitle="Monitor customer churn risk across your portfolio."
            >
                <div className="risk-grid">
                    <RiskCard
                        type="high"
                        title="High Risk"
                        value={
                            statistics.high
                        }
                        text="Immediate retention action recommended."
                    />

                    <RiskCard
                        type="medium"
                        title="Medium Risk"
                        value={
                            statistics.medium
                        }
                        text="Engagement campaign recommended."
                    />

                    <RiskCard
                        type="low"
                        title="Low Risk"
                        value={
                            statistics.low
                        }
                        text="Continue loyalty and relationship activities."
                    />
                </div>
            </Page>
        );
    }

    function RetentionCenter() {
        return (
            <Page
                eyebrow="AUTOMATED CUSTOMER RETENTION"
                title="Retention Operations Center"
                subtitle="Convert ML predictions into actionable banking retention campaigns."
            >
                {message && (
                    <div className="success-box">
                        ✓ {message}
                    </div>
                )}

                {error && (
                    <div className="error-box">
                        ⚠️ {error}
                    </div>
                )}

                <div className="campaign-grid">
                    <CampaignCard
                        type="high"
                        title="Direct Retention"
                        text="Target high-risk customers with immediate personalized retention communication."
                        button="Send Retention Emails"
                        disabled={
                            operationLoading
                        }
                        onClick={() =>
                            runRetentionOperation(
                                "high"
                            )
                        }
                    />

                    <CampaignCard
                        type="medium"
                        title="Engagement Campaign"
                        text="Target medium-risk customers with personalized follow-up and engagement actions."
                        button="Launch Engagement"
                        disabled={
                            operationLoading
                        }
                        onClick={() =>
                            runRetentionOperation(
                                "medium"
                            )
                        }
                    />

                    <CampaignCard
                        type="low"
                        title="Loyalty Campaign"
                        text="Maintain relationships with low-risk customers through loyalty rewards."
                        button="Launch Loyalty"
                        disabled={
                            operationLoading
                        }
                        onClick={() =>
                            runRetentionOperation(
                                "low"
                            )
                        }
                    />
                </div>
            </Page>
        );
    }

    function Demo() {
        return (
            <Page
                eyebrow="30 SECOND PRODUCT DEMO"
                title="How to Use BankRetain AI"
                subtitle="See how customer data moves from upload to AI prediction and finally to retention action."
            >
                <div className="video-container">
                    <video
                        controls
                        preload="metadata"
                        playsInline
                        className="demo-video"
                    >
                        <source
                            src="/customer_retention_ai_30sec_demo.mp4"
                            type="video/mp4"
                        />

                        Your browser does not support
                        the HTML5 video element.
                    </video>
                </div>

                <div className="workflow">
                    <WorkflowItem
                        number="01"
                        title="Upload"
                        text="Customer CSV"
                    />

                    <WorkflowItem
                        number="02"
                        title="Analyze"
                        text="AI engine"
                    />

                    <WorkflowItem
                        number="03"
                        title="Predict"
                        text="Churn probability"
                    />

                    <WorkflowItem
                        number="04"
                        title="Retain"
                        text="Customer action"
                    />
                </div>
            </Page>
        );
    }

    function HowToUse() {
        return (
            <Page
                eyebrow="PRODUCT GUIDE"
                title="How to Use BankRetain"
                subtitle="Four simple steps from customer data to retention action."
            >
                <div className="steps-list">
                    <Step
                        number="01"
                        title="Upload Customer Data"
                        text="Open Dataset Analysis and upload your bank customer CSV."
                    />

                    <Step
                        number="02"
                        title="Run AI Prediction"
                        text="Click Analyze Entire Dataset. The FastAPI AI service calculates churn probability for every customer."
                    />

                    <Step
                        number="03"
                        title="Identify Risk"
                        text="Review High, Medium and Low risk customers in AI Predictions and Risk Analytics."
                    />

                    <Step
                        number="04"
                        title="Launch Retention"
                        text="Use the Retention Operations Center to launch targeted retention operations."
                    />
                </div>
            </Page>
        );
    }

    function About() {
        return (
            <Page
                eyebrow="ABOUT THE APPLICATION"
                title="BankRetain AI"
                subtitle="Customer Retention Intelligence Platform"
            >
                <div className="about-card">
                    <h2>
                        Intelligent Customer
                        Retention
                    </h2>

                    <p>
                        BankRetain AI combines customer
                        analytics, machine learning
                        predictions, risk classification
                        and retention operations in one
                        banking intelligence platform.
                    </p>

                    <div className="about-grid">
                        <InfoCard
                            title="AI Prediction"
                            text="Predict customer churn probability."
                        />

                        <InfoCard
                            title="Risk Analytics"
                            text="Classify customers into High, Medium and Low risk."
                        />

                        <InfoCard
                            title="Retention"
                            text="Turn predictions into targeted customer actions."
                        />
                    </div>
                </div>
            </Page>
        );
    }

    function renderPage() {
        switch (page) {
            case "dashboard":
                return <Dashboard />;

            case "customers":
                return <Customers />;

            case "ai-predictions":
                return <AIPredictions />;

            case "risk":
                return <RiskAnalytics />;

            case "retention":
                return <RetentionCenter />;

            case "dataset":
                return <DatasetAnalysis />;

            case "demo":
                return <Demo />;

            case "how":
                return <HowToUse />;

            case "about":
                return <About />;

            default:
                return <Dashboard />;
        }
    }

    /* ------------------------------------------------------------
       ENTRY FLOW: login -> animated logo intro -> app
    ------------------------------------------------------------ */

    if (phase === "login") {
        return (
            <LoginScreen
                onSuccess={(keepSignedIn) => {
                    if (keepSignedIn) {
                        window.localStorage.setItem(
                            "br_authed",
                            "1"
                        );
                    }
                    setPhase("intro");
                }}
            />
        );
    }

    if (phase === "intro") {
        return (
            <IntroScreen
                onDone={() => setPhase("app")}
            />
        );
    }

    return (
        <div className="app-shell">
            <aside className="sidebar">
                <div className="brand">
                    <div className="brand-icon">
                        AI
                    </div>

                    <div>
                        <strong>
                            BankRetain
                        </strong>

                        <small>
                            CUSTOMER INTELLIGENCE
                        </small>
                    </div>
                </div>

                <nav className="navigation">
                    <NavSection title="MAIN">
                        <NavItem
                            icon="⌂"
                            text="Dashboard"
                            active={
                                page ===
                                "dashboard"
                            }
                            onClick={() =>
                                setPage(
                                    "dashboard"
                                )
                            }
                        />

                        <NavItem
                            icon="♙"
                            text="Customer Details"
                            active={
                                page ===
                                "customers"
                            }
                            onClick={() =>
                                setPage(
                                    "customers"
                                )
                            }
                        />
                    </NavSection>

                    <NavSection title="INTELLIGENCE">
                        <NavItem
                            icon="✦"
                            text="AI Predictions"
                            active={
                                page ===
                                "ai-predictions"
                            }
                            onClick={() =>
                                setPage(
                                    "ai-predictions"
                                )
                            }
                        />

                        <NavItem
                            icon="◇"
                            text="Risk Analytics"
                            active={
                                page === "risk"
                            }
                            onClick={() =>
                                setPage(
                                    "risk"
                                )
                            }
                        />
                    </NavSection>

                    <NavSection title="OPERATIONS">
                        <NavItem
                            icon="↗"
                            text="Retention Center"
                            active={
                                page ===
                                "retention"
                            }
                            onClick={() =>
                                setPage(
                                    "retention"
                                )
                            }
                        />

                        <NavItem
                            icon="▣"
                            text="Dataset Analysis"
                            active={
                                page ===
                                "dataset"
                            }
                            onClick={() =>
                                setPage(
                                    "dataset"
                                )
                            }
                        />
                    </NavSection>

                    <NavSection title="RESOURCES">
                        <NavItem
                            icon="▶"
                            text="Product Demo"
                            active={
                                page === "demo"
                            }
                            onClick={() =>
                                setPage(
                                    "demo"
                                )
                            }
                        />

                        <NavItem
                            icon="?"
                            text="How to Use"
                            active={
                                page === "how"
                            }
                            onClick={() =>
                                setPage("how")
                            }
                        />

                        <NavItem
                            icon="ⓘ"
                            text="About"
                            active={
                                page === "about"
                            }
                            onClick={() =>
                                setPage(
                                    "about"
                                )
                            }
                        />
                    </NavSection>

                    <NavSection title="ACCOUNT">
                        <NavItem
                            icon="↪"
                            text="Logout"
                            active={false}
                            onClick={handleLogout}
                            className="logout-item"
                        />
                    </NavSection>
                </nav>

                <div className="sidebar-bottom">
                    <button
                        className="theme-btn"
                        onClick={() =>
                            setDarkMode(
                                !darkMode
                            )
                        }
                    >
                        {darkMode
                            ? "☀ Light Mode"
                            : "☾ Dark Mode"}
                    </button>

                    <div className="admin-card">
                        <div className="avatar">
                            A
                        </div>

                        <div>
                            <strong>
                                Administrator
                            </strong>

                            <small>
                                Bank Operations
                            </small>
                        </div>
                    </div>
                </div>
            </aside>

            <main className="main-content">
                <header className="topbar">
                    <div className="breadcrumb">
                        <span>
                            BankRetain
                        </span>

                        <b>/</b>

                        <strong>
                            {getPageLabel(page)}
                        </strong>
                    </div>

                    <div className="top-actions">
                        <div className="server-status">
                            <span
                                className={
                                    aiOnline &&
                                    nodeOnline
                                        ? "status-dot online"
                                        : "status-dot offline"
                                }
                            />

                            {aiOnline &&
                            nodeOnline
                                ? "LIVE"
                                : "OFFLINE"}
                        </div>

                        <button
                            className="refresh-btn"
                            onClick={
                                checkServers
                            }
                        >
                            ↻
                        </button>

                        <div className="avatar">
                            A
                        </div>
                    </div>
                </header>

                {renderPage()}

                <footer className="footer">
                    <div className="footer-brand">
                        <div className="brand-icon">
                            AI
                        </div>

                        <div>
                            <strong>
                                BankRetain
                            </strong>

                            <small>
                                CUSTOMER INTELLIGENCE
                            </small>
                        </div>
                    </div>

                    <FooterColumn
                        title="Platform"
                        items={[
                            [
                                "Dashboard",
                                () =>
                                    setPage(
                                        "dashboard"
                                    )
                            ],
                            [
                                "Dataset Analysis",
                                () =>
                                    setPage(
                                        "dataset"
                                    )
                            ]
                        ]}
                    />

                    <FooterColumn
                        title="Data & Tools"
                        items={[
                            [
                                "AI Predictions",
                                () =>
                                    setPage(
                                        "ai-predictions"
                                    )
                            ],
                            [
                                "Risk Analytics",
                                () =>
                                    setPage(
                                        "risk"
                                    )
                            ]
                        ]}
                    />

                    <FooterColumn
                        title="Resources"
                        items={[
                            [
                                "Product Demo",
                                () =>
                                    setPage(
                                        "demo"
                                    )
                            ],
                            [
                                "How to Use",
                                () =>
                                    setPage(
                                        "how"
                                    )
                            ]
                        ]}
                    />

                    <FooterColumn
                        title="Application"
                        items={[
                            [
                                "About Us",
                                () =>
                                    setPage(
                                        "about"
                                    )
                            ],
                            [
                                "Retention Center",
                                () =>
                                    setPage(
                                        "retention"
                                    )
                            ]
                        ]}
                    />
                </footer>

                <div className="copyright">
                    © 2026 BankRetain AI. All rights reserved.
                    <span>
                        Customer Retention Intelligence Platform
                    </span>
                </div>
            </main>
        </div>
    );
}


/* ============================================================
   ENTRY FLOW: LOGIN + ANIMATED LOGO INTRO
============================================================ */

function LoginScreen({ onSuccess }) {
    const [email, setEmail] = useState("admin@bankretain.io");
    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [keepSignedIn, setKeepSignedIn] = useState(true);
    const [loading, setLoading] = useState(false);
    const [formError, setFormError] = useState("");
    const [leaving, setLeaving] = useState(false);

    function handleSubmit(event) {
        event.preventDefault();

        if (!email || !password) {
            setFormError("Enter your email and password.");
            return;
        }

        setFormError("");
        setLoading(true);

        /*
         * No auth endpoint exists on the server yet, so this is
         * a simulated sign-in. Replace this timeout with a real
         * fetch(`${NODE_API}/api/login`, ...) once that route
         * exists, and only continue on a successful response.
         */
        setTimeout(() => {
            setLeaving(true);

            setTimeout(() => {
                onSuccess(keepSignedIn);
            }, 320);
        }, 700);
    }

    return (
        <div className={`auth-screen ${leaving ? "auth-leaving" : ""}`}>
            <div className="auth-blob auth-blob-a" />
            <div className="auth-blob auth-blob-b" />

            <div className="auth-card">
                <div className="auth-card-head">
                    <div className="brand-icon">AI</div>
                    <div>
                        <strong>BankRetain</strong>
                        <small>CUSTOMER INTELLIGENCE</small>
                    </div>
                </div>

                <h1 className="auth-h1">Welcome back</h1>
                <p className="auth-sub">
                    Sign in to view your retention dashboard.
                </p>

                <form onSubmit={handleSubmit}>
                    <div className="auth-field">
                        <label className="auth-label">
                            Work email
                        </label>
                        <input
                            className="auth-input"
                            type="email"
                            placeholder="you@bank.com"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            required
                        />
                    </div>

                    <div className="auth-field">
                        <label className="auth-label">
                            Password
                        </label>
                        <div className="auth-input-wrap">
                            <input
                                className="auth-input"
                                type={showPassword ? "text" : "password"}
                                placeholder="Enter your password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                required
                            />
                            <button
                                type="button"
                                className="auth-eye-toggle"
                                onClick={() => setShowPassword((s) => !s)}
                            >
                                {showPassword ? "Hide" : "Show"}
                            </button>
                        </div>
                    </div>

                    <div className="auth-row-between">
                        <label className="auth-check">
                            <input
                                type="checkbox"
                                checked={keepSignedIn}
                                onChange={(e) =>
                                    setKeepSignedIn(e.target.checked)
                                }
                            />
                            Keep me signed in
                        </label>
                        <a
                            className="auth-link"
                            href="#!"
                            onClick={(e) => e.preventDefault()}
                        >
                            Forgot password?
                        </a>
                    </div>

                    {formError && (
                        <div className="error-box">⚠️ {formError}</div>
                    )}

                    <button
                        className="primary-btn auth-btn"
                        type="submit"
                        disabled={loading}
                    >
                        {loading ? "Signing in…" : "Sign in →"}
                    </button>
                </form>

                <div className="auth-foot">
                    Bank Operations access only · v2.4
                </div>
            </div>
        </div>
    );
}

function IntroScreen({ onDone }) {
    const [exiting, setExiting] = useState(false);

    useEffect(() => {
        const t1 = setTimeout(() => setExiting(true), 1900);
        const t2 = setTimeout(() => onDone(), 2280);
        return () => {
            clearTimeout(t1);
            clearTimeout(t2);
        };
    }, [onDone]);

    function skip() {
        setExiting(true);
        setTimeout(onDone, 280);
    }

    return (
        <div className={`intro-screen ${exiting ? "intro-leaving" : ""}`}>
            <div className="auth-blob auth-blob-a" />
            <div className="auth-blob auth-blob-b" />

            <div className="intro-inner">
                <div className="intro-mark">
                    <span>AI</span>
                </div>

                <div className="intro-word">
                    <span className="intro-word-a">Bank</span>
                    <span className="intro-word-b">Retain</span>
                </div>

                <div className="intro-tag">Customer Intelligence</div>

                <div className="intro-loaddots">
                    <span /><span /><span />
                </div>

                <button className="intro-skip" onClick={skip}>
                    Skip →
                </button>
            </div>
        </div>
    );
}


/* ============================================================
   COMPONENTS
============================================================ */

function Page({
    eyebrow,
    title,
    subtitle,
    children
}) {
    return (
        <div className="page">
            <div className="page-heading">
                <div>
                    <span className="eyebrow">
                        {eyebrow}
                    </span>

                    <h1>{title}</h1>

                    <p>{subtitle}</p>
                </div>
            </div>

            {children}
        </div>
    );
}

function Alert({ text, retry }) {
    return (
        <div className="alert">
            <span>⚠️ {text}</span>

            <button onClick={retry}>
                Retry
            </button>
        </div>
    );
}

function StatCard({
    title,
    value,
    subtitle,
    danger
}) {
    return (
        <div
            className={
                danger
                    ? "stat-card danger"
                    : "stat-card"
            }
        >
            <span>{title}</span>

            <strong>{value}</strong>

            <small>{subtitle}</small>
        </div>
    );
}

function QuickCard({
    icon,
    title,
    text,
    onClick
}) {
    return (
        <button
            className="quick-card"
            onClick={onClick}
        >
            <div className="quick-icon">
                {icon}
            </div>

            <strong>{title}</strong>

            <span>{text}</span>

            <b>Open →</b>
        </button>
    );
}

function SummaryCard({
    label,
    value,
    type
}) {
    return (
        <div
            className={`summary-card ${
                type || ""
            }`}
        >
            <span>{label}</span>

            <strong>{value}</strong>
        </div>
    );
}

function AnalysisSummary({ result }) {
    return (
        <div className="analysis-summary">
            <SummaryCard
                label="TOTAL"
                value={
                    result.total_customers
                }
            />

            <SummaryCard
                label="CHURN RATE"
                value={`${result.churn_rate}%`}
            />

            <SummaryCard
                label="HIGH RISK"
                value={result.high_risk}
                type="high"
            />

            <SummaryCard
                label="MEDIUM RISK"
                value={result.medium_risk}
                type="medium"
            />

            <SummaryCard
                label="LOW RISK"
                value={result.low_risk}
                type="low"
            />

            <SummaryCard
                label="RETENTION"
                value={`${result.retention_rate}%`}
            />
        </div>
    );
}

function RiskBadge({ risk }) {
    const normalized =
        String(risk || "")
            .toLowerCase();

    return (
        <span
            className={`risk-badge ${normalized}`}
        >
            {risk || "Unknown"}
        </span>
    );
}

function RiskCard({
    type,
    title,
    value,
    text
}) {
    return (
        <div className={`risk-card ${type}`}>
            <div className="risk-circle" />

            <span>{title}</span>

            <strong>{value}</strong>

            <p>{text}</p>
        </div>
    );
}

function CampaignCard({
    type,
    title,
    text,
    button,
    onClick,
    disabled
}) {
    return (
        <div
            className={`campaign-card ${type}`}
        >
            <div className="campaign-circle" />

            <span>
                {type.toUpperCase()} RISK
            </span>

            <h2>{title}</h2>

            <p>{text}</p>

            <button
                onClick={onClick}
                disabled={disabled}
            >
                {button}
            </button>
        </div>
    );
}

function WorkflowItem({
    number,
    title,
    text
}) {
    return (
        <div className="workflow-item">
            <div className="workflow-number">
                {number}
            </div>

            <strong>{title}</strong>

            <span>{text}</span>
        </div>
    );
}

function Step({
    number,
    title,
    text
}) {
    return (
        <div className="step-card">
            <div className="step-number">
                {number}
            </div>

            <div>
                <h2>{title}</h2>

                <p>{text}</p>
            </div>
        </div>
    );
}

function InfoCard({
    title,
    text
}) {
    return (
        <div className="info-card">
            <strong>{title}</strong>

            <span>{text}</span>
        </div>
    );
}

function EmptyState({
    title,
    text,
    button,
    onClick
}) {
    return (
        <div className="empty-state">
            <div className="empty-icon">
                ✦
            </div>

            <h2>{title}</h2>

            <p>{text}</p>

            {button && (
                <button
                    className="primary-btn"
                    onClick={onClick}
                >
                    {button}
                </button>
            )}
        </div>
    );
}

function NavSection({
    title,
    children
}) {
    return (
        <div className="nav-section">
            <h4>{title}</h4>

            {children}
        </div>
    );
}

function NavItem({
    icon,
    text,
    active,
    onClick,
    className = ""
}) {
    return (
        <button
            className={
                `${active ? "nav-item active" : "nav-item"} ${className}`
            }
            onClick={onClick}
        >
            <span>{icon}</span>

            {text}
        </button>
    );
}

function FooterColumn({
    title,
    items
}) {
    return (
        <div className="footer-column">
            <strong>{title}</strong>

            {items.map(
                ([label, action]) => (
                    <button
                        key={label}
                        onClick={action}
                    >
                        {label}
                    </button>
                )
            )}
        </div>
    );
}

export default App;