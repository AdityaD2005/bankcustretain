import React from "react";

function Footer({ setActivePage }) {

    const navigate = (page) => {

        if (setActivePage) {
            setActivePage(page);
        }

        window.scrollTo({
            top: 0,
            behavior: "smooth"
        });
    };


    return (

        <footer className="enterprise-footer">

            {/* =====================================================
                MAIN FOOTER
            ===================================================== */}

            <div className="footer-main">

                <div className="footer-container">


                    {/* =================================================
                        BRAND
                    ================================================= */}

                    <div className="footer-brand">

                        <div className="footer-logo">

                            <span className="footer-logo-icon">
                                AI
                            </span>

                            <div>

                                <strong>
                                    BankRetain
                                </strong>

                                <span>
                                    Customer Intelligence
                                </span>

                            </div>

                        </div>


                        <p className="footer-description">

                            AI-powered banking customer retention
                            platform designed to identify churn risk,
                            understand customer behavior and automate
                            retention strategies.

                        </p>


                        <div className="footer-status">

                            <span className="footer-online-dot"></span>

                            <span>
                                AI Engine Online
                            </span>

                        </div>

                    </div>


                    {/* =================================================
                        PLATFORM
                    ================================================= */}

                    <div className="footer-column">

                        <h3>
                            Platform
                        </h3>

                        <button onClick={() => navigate("dashboard")}>
                            Dashboard
                        </button>

                        <button onClick={() => navigate("customers")}>
                            Customers
                        </button>

                        <button onClick={() => navigate("predictions")}>
                            AI Predictions
                        </button>

                        <button onClick={() => navigate("analytics")}>
                            Risk Analytics
                        </button>

                        <button onClick={() => navigate("retention")}>
                            Retention Center
                        </button>

                    </div>


                    {/* =================================================
                        DATA & TOOLS
                    ================================================= */}

                    <div className="footer-column">

                        <h3>
                            Data & Tools
                        </h3>

                        <button onClick={() => navigate("dataset")}>
                            Dataset Analysis
                        </button>

                        <button onClick={() => navigate("predictions")}>
                            Churn Prediction
                        </button>

                        <button onClick={() => navigate("analytics")}>
                            Customer Analytics
                        </button>

                        <button onClick={() => navigate("retention")}>
                            Retention Operations
                        </button>

                        <button onClick={() => navigate("demo")}>
                            Product Demo
                        </button>

                    </div>


                    {/* =================================================
                        RESOURCES
                    ================================================= */}

                    <div className="footer-column">

                        <h3>
                            Resources
                        </h3>

                        <button onClick={() => navigate("guide")}>
                            How to Use
                        </button>

                        <button onClick={() => navigate("demo")}>
                            Video Demo
                        </button>

                        <button onClick={() => navigate("about")}>
                            About Application
                        </button>

                        <button>
                            Documentation
                        </button>

                        <button>
                            System Information
                        </button>

                    </div>


                    {/* =================================================
                        COMPANY
                    ================================================= */}

                    <div className="footer-column">

                        <h3>
                            Application
                        </h3>

                        <button onClick={() => navigate("about")}>
                            About Us
                        </button>

                        <button>
                            Technology
                        </button>

                        <button>
                            Machine Learning
                        </button>

                        <button>
                            Privacy
                        </button>

                        <button>
                            Security
                        </button>

                    </div>


                    {/* =================================================
                        DESCRIPTION
                    ================================================= */}

                    <div className="footer-info">

                        <div className="footer-language">

                            <span className="language-icon">
                                🌐
                            </span>

                            <span>
                                English
                            </span>

                            <span className="language-arrow">
                                ▾
                            </span>

                        </div>


                        <div className="footer-divider"></div>


                        <p>

                            BankRetain is an AI-powered customer
                            retention intelligence platform that
                            helps banking teams transform customer
                            data into actionable retention decisions.

                        </p>


                        <p>

                            Analyze customer behavior, predict churn
                            probability, identify high-risk customers
                            and execute targeted retention campaigns
                            from one integrated platform.

                        </p>


                        {/* SOCIAL LINKS */}

                        <div className="footer-social">

                            <a href="#" aria-label="LinkedIn">
                                in
                            </a>

                            <a href="#" aria-label="GitHub">
                                Git
                            </a>

                            <a href="#" aria-label="X">
                                X
                            </a>

                            <a href="#" aria-label="YouTube">
                                ▶
                            </a>

                            <a href="#" aria-label="Email">
                                @
                            </a>

                        </div>

                    </div>

                </div>

            </div>


            {/* =====================================================
                FOOTER BOTTOM
            ===================================================== */}

            <div className="footer-bottom">

                <div className="footer-bottom-container">

                    <div>

                        © 2026
                        <strong>
                            {" "}BankRetain AI
                        </strong>

                        . All rights reserved.

                    </div>


                    <div className="footer-bottom-links">

                        <span>
                            Customer Retention Intelligence
                        </span>

                        <span>
                            •
                        </span>

                        <span>
                            AI Analytics Platform
                        </span>

                        <span>
                            •
                        </span>

                        <span>
                            Version 2.0
                        </span>

                    </div>


                    <div>

                        Built with AI & Machine Learning

                    </div>

                </div>

            </div>


            {/* =====================================================
                FLOATING SUPPORT
            ===================================================== */}

            <button
                className="footer-support"
                title="Customer Support"
                onClick={() =>
                    alert(
                        "Welcome to BankRetain AI Support.\n\nFor assistance, contact the application administrator."
                    )
                }
            >

                💬

            </button>


        </footer>

    );

}

export default Footer;