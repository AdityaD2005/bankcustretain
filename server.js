const express = require("express");
const cors = require("cors");
const multer = require("multer");
const csvParser = require("csv-parser");
const axios = require("axios");
const FormData = require("form-data");
const stream = require("stream");

const pool = require("./db");

const app = express();

const PORT = 5000;
const ML_URL = "http://127.0.0.1:8000";


/* ============================================================
   MIDDLEWARE
============================================================ */

app.use(
    cors({
        origin: [
            "http://localhost:5173",
            "http://127.0.0.1:5173"
        ],
        methods: [
            "GET",
            "POST",
            "PUT",
            "DELETE",
            "OPTIONS"
        ],
        allowedHeaders: [
            "Content-Type",
            "Authorization"
        ]
    })
);

app.use(
    express.json({
        limit: "50mb"
    })
);


/* ============================================================
   MULTER
============================================================ */

const upload = multer({
    storage: multer.memoryStorage(),

    limits: {
        fileSize: 50 * 1024 * 1024
    },

    fileFilter: (req, file, cb) => {

        const isCSV =
            file.originalname
                .toLowerCase()
                .endsWith(".csv");

        if (!isCSV) {
            return cb(
                new Error(
                    "Only CSV files are allowed."
                )
            );
        }

        cb(null, true);
    }
});


/* ============================================================
   CSV PARSER
============================================================ */

function parseCSV(buffer) {

    return new Promise(
        (resolve, reject) => {

            const rows = [];

            const readable =
                new stream.Readable();

            readable.push(buffer);
            readable.push(null);

            readable
                .pipe(csvParser())
                .on(
                    "data",
                    (row) => {
                        rows.push(row);
                    }
                )
                .on(
                    "end",
                    () => {
                        resolve(rows);
                    }
                )
                .on(
                    "error",
                    (error) => {
                        reject(error);
                    }
                );
        }
    );
}


/* ============================================================
   NORMALIZE COLUMN NAME
============================================================ */

function normalizeColumnName(value) {

    return String(value || "")
        .trim()
        .toLowerCase()
        .replace(/[\s_\-]/g, "");
}


/* ============================================================
   GET CSV VALUE
============================================================ */

function getValue(
    row,
    columnName
) {

    const target =
        normalizeColumnName(
            columnName
        );

    for (
        const key of Object.keys(row)
    ) {

        if (
            normalizeColumnName(key) ===
            target
        ) {

            const value =
                row[key];

            if (
                value === undefined ||
                value === null ||
                String(value).trim() === ""
            ) {
                return null;
            }

            return value;
        }
    }

    return null;
}


/* ============================================================
   NUMBER HELPER
============================================================ */

function getNumber(
    row,
    columnName
) {

    const value =
        getValue(
            row,
            columnName
        );

    if (
        value === null ||
        value === undefined ||
        value === ""
    ) {
        return null;
    }

    const number =
        Number(
            String(value)
                .replace(/,/g, "")
                .trim()
        );

    if (
        Number.isNaN(number)
    ) {
        return null;
    }

    return number;
}


/* ============================================================
   TEXT HELPER
============================================================ */

function getText(
    row,
    columnName
) {

    const value =
        getValue(
            row,
            columnName
        );

    if (
        value === null ||
        value === undefined
    ) {
        return null;
    }

    return String(value).trim();
}


/* ============================================================
   RISK NORMALIZER
============================================================ */

function normalizeRisk(risk) {

    const value =
        String(
            risk || "Low"
        )
            .trim()
            .toLowerCase();

    if (value === "high") {
        return "High";
    }

    if (value === "medium") {
        return "Medium";
    }

    return "Low";
}


/* ============================================================
   PREDICTION NORMALIZER
============================================================ */

function normalizePrediction(
    prediction
) {

    const value =
        String(
            prediction ||
            "Likely to Stay"
        )
            .trim()
            .toLowerCase();

    if (
        value.includes("churn")
    ) {
        return "Likely to Churn";
    }

    return "Likely to Stay";
}


/* ============================================================
   RECOMMENDED ACTION
============================================================ */

function getRecommendedAction(
    risk
) {

    const normalized =
        normalizeRisk(risk);

    if (
        normalized === "High"
    ) {

        return (
            "Send immediate retention email"
        );
    }

    if (
        normalized === "Medium"
    ) {

        return (
            "Send personalized engagement offer"
        );
    }

    return (
        "Send loyalty benefits notification"
    );
}


/* ============================================================
   HOME
============================================================ */

app.get(
    "/",
    (req, res) => {

        res.json({
            success: true,

            application:
                "Bank Customer Retention Intelligence",

            status:
                "running",

            backend:
                `http://localhost:${PORT}`,

            ml_service:
                ML_URL,

            endpoints: {
                health:
                    "/api/health",

                stats:
                    "/api/stats",

                customers:
                    "/api/customers",

                predictions:
                    "/api/predictions",

                bulk_predict:
                    "/api/bulk-predict",

                retention:
                    "/api/retention-actions"
            }
        });
    }
);


/* ============================================================
   HEALTH CHECK
============================================================ */

app.get(
    "/api/health",
    async (req, res) => {

        try {

            const [
                rows
            ] =
                await pool.execute(
                    "SELECT 1 AS connected"
                );

            res.json({

                success: true,

                status:
                    "Backend and MySQL connected",

                mysql:
                    rows[0].connected === 1,

                ml_service:
                    ML_URL,

                backend_port:
                    PORT
            });

        } catch (error) {

            console.error(
                "Health check error:",
                error.message
            );

            res.status(500).json({

                success: false,

                status:
                    "Database connection failed",

                error:
                    error.message
            });
        }
    }
);


/* ============================================================
   DASHBOARD STATISTICS
============================================================ */

app.get(
    "/api/stats",
    async (req, res) => {

        try {

            const [
                rows
            ] =
                await pool.execute(`
                    SELECT

                        COUNT(*) AS total_customers,

                        SUM(
                            CASE
                                WHEN prediction =
                                    'Likely to Churn'
                                THEN 1
                                ELSE 0
                            END
                        ) AS likely_to_churn,

                        SUM(
                            CASE
                                WHEN prediction =
                                    'Likely to Stay'
                                THEN 1
                                ELSE 0
                            END
                        ) AS likely_to_stay,

                        SUM(
                            CASE
                                WHEN LOWER(risk_level) =
                                    'high'
                                THEN 1
                                ELSE 0
                            END
                        ) AS high_risk,

                        SUM(
                            CASE
                                WHEN LOWER(risk_level) =
                                    'medium'
                                THEN 1
                                ELSE 0
                            END
                        ) AS medium_risk,

                        SUM(
                            CASE
                                WHEN LOWER(risk_level) =
                                    'low'
                                THEN 1
                                ELSE 0
                            END
                        ) AS low_risk

                    FROM bank_predictions
                `);

            const data =
                rows[0] || {};

            const total =
                Number(
                    data.total_customers || 0
                );

            const churn =
                Number(
                    data.likely_to_churn || 0
                );

            const retained =
                Number(
                    data.likely_to_stay || 0
                );

            const high =
                Number(
                    data.high_risk || 0
                );

            const medium =
                Number(
                    data.medium_risk || 0
                );

            const low =
                Number(
                    data.low_risk || 0
                );

            const churnRate =
                total > 0
                    ? Number(
                        (
                            (
                                churn /
                                total
                            ) * 100
                        ).toFixed(2)
                    )
                    : 0;

            const retentionRate =
                total > 0
                    ? Number(
                        (
                            (
                                retained /
                                total
                            ) * 100
                        ).toFixed(2)
                    )
                    : 0;

            res.json({

                success: true,

                total_customers:
                    total,

                likely_to_churn:
                    churn,

                likely_to_stay:
                    retained,

                churn_rate:
                    churnRate,

                retention_rate:
                    retentionRate,

                high_risk:
                    high,

                medium_risk:
                    medium,

                low_risk:
                    low
            });

        } catch (error) {

            console.error(
                "Statistics error:",
                error.message
            );

            res.status(500).json({

                success: false,

                message:
                    "Unable to load dashboard statistics",

                error:
                    error.message
            });
        }
    }
);


/* ============================================================
   GET CUSTOMERS
============================================================ */

app.get(
    "/api/customers",
    async (req, res) => {

        try {

            const [
                rows
            ] =
                await pool.execute(`
                    SELECT

                        id,
                        customer_id,
                        age,
                        gender,
                        city_tier,
                        employment_type,
                        customer_segment,
                        tenure_months,
                        monthly_income,
                        account_balance,
                        credit_score,
                        product_type,
                        products_used,
                        preferred_channel,
                        loyalty_member,
                        transactions_last_3m,
                        transactions_previous_3m,
                        transaction_change_pct,
                        avg_transaction_value,
                        app_usage_hours_last_3m,
                        app_usage_hours_previous_3m,
                        app_usage_change_pct,
                        last_login_days_ago,
                        customer_support_calls,
                        complaints

                    FROM bank_customers

                    ORDER BY id DESC
                `);

            res.json({
                success: true,
                total: rows.length,
                customers: rows
            });

        } catch (error) {

            console.error(
                "Customer loading error:",
                error.message
            );

            res.status(500).json({

                success: false,

                message:
                    "Unable to load customers",

                error:
                    error.message
            });
        }
    }
);


/* ============================================================
   GET ALL PREDICTIONS
============================================================ */

app.get(
    "/api/predictions",
    async (req, res) => {

        try {

            const [
                rows
            ] =
                await pool.execute(`
                    SELECT

                        id,
                        customer_id,
                        prediction,
                        churn_probability,
                        risk_level,
                        recommended_action,
                        created_at

                    FROM bank_predictions

                    ORDER BY id DESC
                `);

            /*
             * Return the array directly.
             *
             * This is compatible with the latest
             * App.jsx:
             *
             * const data = await response.json()
             *
             * setPredictions(data)
             */

            res.json(rows);

        } catch (error) {

            console.error(
                "Prediction loading error:",
                error.message
            );

            res.status(500).json({

                success: false,

                message:
                    "Unable to load predictions",

                error:
                    error.message
            });
        }
    }
);


/* ============================================================
   GET PREDICTIONS BY RISK
============================================================ */

app.get(
    "/api/predictions/:risk",
    async (req, res) => {

        try {

            const requestedRisk =
                String(
                    req.params.risk
                ).toLowerCase();

            let risk;

            if (
                requestedRisk === "high"
            ) {
                risk = "High";
            }
            else if (
                requestedRisk === "medium"
            ) {
                risk = "Medium";
            }
            else if (
                requestedRisk === "low"
            ) {
                risk = "Low";
            }
            else {

                return res.status(400).json({
                    success: false,
                    message:
                        "Risk must be High, Medium or Low."
                });
            }

            const [
                rows
            ] =
                await pool.execute(`
                    SELECT

                        id,
                        customer_id,
                        prediction,
                        churn_probability,
                        risk_level,
                        recommended_action,
                        created_at

                    FROM bank_predictions

                    WHERE LOWER(risk_level) =
                        LOWER(?)

                    ORDER BY
                        churn_probability DESC
                `, [risk]);

            res.json(rows);

        } catch (error) {

            console.error(
                "Risk prediction error:",
                error.message
            );

            res.status(500).json({

                success: false,

                message:
                    "Unable to load risk customers",

                error:
                    error.message
            });
        }
    }
);


/* ============================================================
   BULK CSV ANALYSIS
============================================================ */

app.post(
    "/api/bulk-predict",
    upload.single("file"),

    async (req, res) => {

        let connection = null;

        try {

            console.log("");
            console.log(
                "=========================================="
            );

            console.log(
                "BANKRETAIN BULK ANALYSIS STARTED"
            );

            console.log(
                "=========================================="
            );


            /* --------------------------------------------
               CHECK FILE
            -------------------------------------------- */

            if (!req.file) {

                return res.status(400).json({

                    success: false,

                    message:
                        "Please upload a CSV file."
                });
            }


            console.log(
                "CSV File:",
                req.file.originalname
            );

            console.log(
                "File Size:",
                (
                    req.file.size /
                    1024 /
                    1024
                ).toFixed(2),
                "MB"
            );


            /* --------------------------------------------
               PARSE CSV
            -------------------------------------------- */

            const customers =
                await parseCSV(
                    req.file.buffer
                );


            console.log(
                "CSV Rows:",
                customers.length
            );


            if (
                customers.length === 0
            ) {

                return res.status(400).json({

                    success: false,

                    message:
                        "CSV contains no customer records."
                });
            }


            /* --------------------------------------------
               CHECK CUSTOMER ID
            -------------------------------------------- */

            const firstCustomer =
                customers[0];

            const firstCustomerId =
                getValue(
                    firstCustomer,
                    "customer_id"
                );


            if (
                !firstCustomerId
            ) {

                return res.status(400).json({

                    success: false,

                    message:
                        "CSV must contain a customer_id column."
                });
            }


            /* --------------------------------------------
               SEND CSV TO FASTAPI FIRST
               
               This is important.

               We don't delete existing MySQL data
               until AI analysis succeeds.
            -------------------------------------------- */

            console.log(
                "Sending CSV to FastAPI..."
            );


            const form =
                new FormData();


            form.append(
                "file",
                req.file.buffer,
                {
                    filename:
                        req.file.originalname,

                    contentType:
                        "text/csv"
                }
            );


            let mlResponse;


            try {

                mlResponse =
                    await axios.post(
                        `${ML_URL}/predict-batch`,
                        form,
                        {
                            headers:
                                form.getHeaders(),

                            maxContentLength:
                                Infinity,

                            maxBodyLength:
                                Infinity,

                            timeout:
                                300000
                        }
                    );

            } catch (mlError) {

                console.error(
                    "FastAPI error:"
                );

                console.error(
                    mlError.response?.data ||
                    mlError.message
                );


                return res.status(502).json({

                    success: false,

                    message:
                        "Unable to connect to FastAPI prediction service.",

                    error:
                        mlError.response?.data ||
                        mlError.message,

                    fastapi_url:
                        `${ML_URL}/predict-batch`
                });
            }


            const mlResult =
                mlResponse.data;


            console.log(
                "FastAPI analysis completed."
            );


            console.log(
                "Total Customers:",
                mlResult.total_customers
            );


            const results =
                Array.isArray(
                    mlResult.results
                )
                    ? mlResult.results
                    : [];


            console.log(
                "Predictions Returned:",
                results.length
            );


            if (
                results.length === 0
            ) {

                return res.status(500).json({

                    success: false,

                    message:
                        "FastAPI returned no prediction results.",

                    fastapi_response:
                        mlResult
                });
            }


            /* --------------------------------------------
               START MYSQL TRANSACTION
            -------------------------------------------- */

            connection =
                await pool.getConnection();

            await connection.beginTransaction();


            /* --------------------------------------------
               DELETE OLD PREDICTIONS FIRST
               
               Required because bank_predictions has
               a foreign key to bank_customers.
            -------------------------------------------- */

            await connection.execute(
                "DELETE FROM bank_predictions"
            );


            /* --------------------------------------------
               DELETE OLD CUSTOMERS
            -------------------------------------------- */

            await connection.execute(
                "DELETE FROM bank_customers"
            );


            console.log(
                "Old customer and prediction data cleared."
            );


            /* --------------------------------------------
               INSERT CUSTOMERS
            -------------------------------------------- */

            let customersInserted = 0;

            const insertedCustomerIds =
                new Set();


            for (
                const row
                of customers
            ) {

                const customerId =
                    getText(
                        row,
                        "customer_id"
                    );


                if (
                    !customerId
                ) {
                    continue;
                }


                /*
                 * Prevent duplicate customer IDs
                 * from crashing the UNIQUE constraint.
                 */

                if (
                    insertedCustomerIds.has(
                        customerId
                    )
                ) {
                    continue;
                }


                insertedCustomerIds.add(
                    customerId
                );


                await connection.execute(
                    `
                    INSERT INTO bank_customers
                    (
                        customer_id,
                        age,
                        gender,
                        city_tier,
                        employment_type,
                        customer_segment,
                        tenure_months,
                        monthly_income,
                        account_balance,
                        credit_score,
                        product_type,
                        products_used,
                        preferred_channel,
                        loyalty_member,
                        transactions_last_3m,
                        transactions_previous_3m,
                        transaction_change_pct,
                        avg_transaction_value,
                        app_usage_hours_last_3m,
                        app_usage_hours_previous_3m,
                        app_usage_change_pct,
                        last_login_days_ago,
                        customer_support_calls,
                        complaints
                    )

                    VALUES
                    (
                        ?,
                        ?,
                        ?,
                        ?,
                        ?,
                        ?,
                        ?,
                        ?,
                        ?,
                        ?,
                        ?,
                        ?,
                        ?,
                        ?,
                        ?,
                        ?,
                        ?,
                        ?,
                        ?,
                        ?,
                        ?,
                        ?,
                        ?,
                        ?
                    )
                    `,

                    [

                        customerId,

                        getNumber(
                            row,
                            "age"
                        ),

                        getText(
                            row,
                            "gender"
                        ),

                        getText(
                            row,
                            "city_tier"
                        ),

                        getText(
                            row,
                            "employment_type"
                        ),

                        getText(
                            row,
                            "customer_segment"
                        ),

                        getNumber(
                            row,
                            "tenure_months"
                        ),

                        getNumber(
                            row,
                            "monthly_income"
                        ),

                        getNumber(
                            row,
                            "account_balance"
                        ),

                        getNumber(
                            row,
                            "credit_score"
                        ),

                        getText(
                            row,
                            "product_type"
                        ),

                        getNumber(
                            row,
                            "products_used"
                        ),

                        getText(
                            row,
                            "preferred_channel"
                        ),

                        getNumber(
                            row,
                            "loyalty_member"
                        ),

                        getNumber(
                            row,
                            "transactions_last_3m"
                        ),

                        getNumber(
                            row,
                            "transactions_previous_3m"
                        ),

                        getNumber(
                            row,
                            "transaction_change_pct"
                        ),

                        getNumber(
                            row,
                            "avg_transaction_value"
                        ),

                        getNumber(
                            row,
                            "app_usage_hours_last_3m"
                        ),

                        getNumber(
                            row,
                            "app_usage_hours_previous_3m"
                        ),

                        getNumber(
                            row,
                            "app_usage_change_pct"
                        ),

                        getNumber(
                            row,
                            "last_login_days_ago"
                        ),

                        getNumber(
                            row,
                            "customer_support_calls"
                        ),

                        getNumber(
                            row,
                            "complaints"
                        )
                    ]
                );


                customersInserted++;
            }


            console.log(
                "Customers inserted:",
                customersInserted
            );


            if (
                customersInserted === 0
            ) {

                throw new Error(
                    "No valid customers could be inserted."
                );
            }


            /* --------------------------------------------
               SAVE AI PREDICTIONS
            -------------------------------------------- */

            let predictionsSaved = 0;

            const savedPredictionIds =
                new Set();


            for (
                const result
                of results
            ) {

                const customerId =
                    String(
                        result.customer_id ||
                        ""
                    ).trim();


                if (
                    !customerId
                ) {

                    console.warn(
                        "Skipping prediction without customer_id."
                    );

                    continue;
                }


                /*
                 * Foreign key protection.
                 *
                 * Verify customer exists before
                 * inserting prediction.
                 */

                const [
                    customerRows
                ] =
                    await connection.execute(
                        `
                        SELECT
                            customer_id

                        FROM bank_customers

                        WHERE customer_id = ?

                        LIMIT 1
                        `,
                        [customerId]
                    );


                if (
                    customerRows.length === 0
                ) {

                    console.warn(
                        "Skipping prediction because customer does not exist:",
                        customerId
                    );

                    continue;
                }


                const prediction =
                    normalizePrediction(
                        result.prediction
                    );


                let probability =
                    Number(
                        result.churn_probability ||
                        0
                    );


                /*
                 * Protect DECIMAL(6,2)
                 */

                if (
                    probability < 0
                ) {
                    probability = 0;
                }

                if (
                    probability > 100
                ) {
                    probability = 100;
                }


                probability =
                    Number(
                        probability.toFixed(2)
                    );


                const risk =
                    normalizeRisk(
                        result.risk_level
                    );


                const action =
                    result.recommended_action ||
                    getRecommendedAction(
                        risk
                    );


                /*
                 * Prevent duplicate prediction
                 * records in one AI response.
                 */

                if (
                    savedPredictionIds.has(
                        customerId
                    )
                ) {
                    continue;
                }


                savedPredictionIds.add(
                    customerId
                );


                await connection.execute(
                    `
                    INSERT INTO bank_predictions
                    (
                        customer_id,
                        prediction,
                        churn_probability,
                        risk_level,
                        recommended_action
                    )

                    VALUES
                    (
                        ?,
                        ?,
                        ?,
                        ?,
                        ?
                    )
                    `,

                    [
                        customerId,
                        prediction,
                        probability,
                        risk,
                        action
                    ]
                );


                predictionsSaved++;
            }


            console.log(
                "Predictions saved:",
                predictionsSaved
            );


            if (
                predictionsSaved === 0
            ) {

                throw new Error(
                    "No AI predictions could be saved."
                );
            }


            /* --------------------------------------------
               VERIFY DATABASE
            -------------------------------------------- */

            const [
                customerCountRows
            ] =
                await connection.execute(
                    `
                    SELECT
                        COUNT(*) AS total

                    FROM bank_customers
                    `
                );


            const [
                predictionCountRows
            ] =
                await connection.execute(
                    `
                    SELECT
                        COUNT(*) AS total

                    FROM bank_predictions
                    `
                );


            const databaseCustomers =
                Number(
                    customerCountRows[0].total
                );


            const databasePredictions =
                Number(
                    predictionCountRows[0].total
                );


            console.log(
                "MySQL customers:",
                databaseCustomers
            );


            console.log(
                "MySQL predictions:",
                databasePredictions
            );


            /* --------------------------------------------
               COMMIT
            -------------------------------------------- */

            await connection.commit();

            connection.release();

            connection = null;


            /* --------------------------------------------
               FINAL RESPONSE
            -------------------------------------------- */

            const response = {

                success: true,

                message:
                    "Bank customer dataset analyzed successfully.",

                filename:
                    req.file.originalname,

                total_customers:
                    Number(
                        mlResult.total_customers ||
                        customers.length
                    ),

                likely_to_churn:
                    Number(
                        mlResult.likely_to_churn ||
                        0
                    ),

                likely_to_stay:
                    Number(
                        mlResult.likely_to_stay ||
                        0
                    ),

                churn_rate:
                    Number(
                        mlResult.churn_rate ||
                        0
                    ),

                retention_rate:
                    Number(
                        mlResult.retention_rate ||
                        0
                    ),

                high_risk:
                    Number(
                        mlResult.high_risk ||
                        0
                    ),

                medium_risk:
                    Number(
                        mlResult.medium_risk ||
                        0
                    ),

                low_risk:
                    Number(
                        mlResult.low_risk ||
                        0
                    ),

                customers_inserted:
                    customersInserted,

                predictions_saved:
                    predictionsSaved,

                results:
                    results
            };


            console.log("");
            console.log(
                "=========================================="
            );

            console.log(
                "BULK ANALYSIS COMPLETED SUCCESSFULLY"
            );

            console.log(
                "Customers:",
                customersInserted
            );

            console.log(
                "Predictions:",
                predictionsSaved
            );

            console.log(
                "=========================================="
            );


            res.json(response);

        } catch (error) {

            console.error("");
            console.error(
                "=========================================="
            );

            console.error(
                "BULK ANALYSIS ERROR"
            );

            console.error(
                "=========================================="
            );

            console.error(
                error.response?.data ||
                error.message
            );


            if (
                connection
            ) {

                try {
                    await connection.rollback();
                }
                catch (
                    rollbackError
                ) {

                    console.error(
                        "Rollback error:",
                        rollbackError.message
                    );
                }

                connection.release();

                connection = null;
            }


            res.status(500).json({

                success: false,

                message:
                    "Bulk analysis failed.",

                error:
                    error.response?.data ||
                    error.message
            });
        }
    }
);


/* ============================================================
   IMPORT PREDICTIONS
   ------------------------------------------------------------
   This route is also included because your current App.jsx
   can analyze directly through FastAPI and then send the
   results here.
============================================================ */

app.post(
    "/api/predictions/import",
    async (req, res) => {

        let connection = null;

        try {

            const {
                filename,
                results
            } = req.body;


            if (
                !Array.isArray(results) ||
                results.length === 0
            ) {

                return res.status(400).json({

                    success: false,

                    message:
                        "No prediction results received."
                });
            }


            connection =
                await pool.getConnection();


            await connection.beginTransaction();


            let saved =
                0;


            for (
                const result
                of results
            ) {

                const customerId =
                    String(
                        result.customer_id ||
                        ""
                    ).trim();


                if (
                    !customerId
                ) {
                    continue;
                }


                /*
                 * Create customer if it doesn't
                 * already exist.
                 */

                await connection.execute(
                    `
                    INSERT INTO bank_customers
                    (
                        customer_id
                    )

                    VALUES
                    (?)

                    ON DUPLICATE KEY UPDATE
                        customer_id =
                            VALUES(customer_id)
                    `,
                    [customerId]
                );


                const prediction =
                    normalizePrediction(
                        result.prediction
                    );


                let probability =
                    Number(
                        result.churn_probability ||
                        0
                    );


                probability =
                    Math.max(
                        0,
                        Math.min(
                            100,
                            probability
                        )
                    );


                probability =
                    Number(
                        probability.toFixed(2)
                    );


                const risk =
                    normalizeRisk(
                        result.risk_level
                    );


                const action =
                    result.recommended_action ||
                    getRecommendedAction(
                        risk
                    );


                await connection.execute(
                    `
                    INSERT INTO bank_predictions
                    (
                        customer_id,
                        prediction,
                        churn_probability,
                        risk_level,
                        recommended_action
                    )

                    VALUES
                    (?, ?, ?, ?, ?)
                    `,
                    [
                        customerId,
                        prediction,
                        probability,
                        risk,
                        action
                    ]
                );


                saved++;
            }


            await connection.commit();

            connection.release();

            connection = null;


            res.json({

                success: true,

                message:
                    "Predictions successfully saved.",

                filename:
                    filename || null,

                predictions_saved:
                    saved
            });

        } catch (error) {

            if (
                connection
            ) {

                try {
                    await connection.rollback();
                }
                catch (
                    rollbackError
                ) {
                    console.error(
                        rollbackError.message
                    );
                }

                connection.release();
            }


            console.error(
                "Prediction import error:",
                error.message
            );


            res.status(500).json({

                success: false,

                message:
                    "Unable to save predictions.",

                error:
                    error.message
            });
        }
    }
);


/* ============================================================
   RETENTION OPERATIONS
============================================================ */

app.post(
    "/api/retention-actions",
    async (req, res) => {

        try {

            const risk =
                req.body.risk;


            const allowed =
                [
                    "High",
                    "Medium",
                    "Low"
                ];


            if (
                !allowed.includes(risk)
            ) {

                return res.status(400).json({

                    success: false,

                    message:
                        "Risk must be High, Medium or Low."
                });
            }


            const [
                customers
            ] =
                await pool.execute(
                    `
                    SELECT

                        customer_id,
                        prediction,
                        churn_probability,
                        risk_level,
                        recommended_action

                    FROM bank_predictions

                    WHERE LOWER(risk_level) =
                        LOWER(?)

                    ORDER BY
                        churn_probability DESC
                    `,
                    [risk]
                );


            let operation;
            let priority;
            let message;


            if (
                risk === "High"
            ) {

                operation =
                    "DIRECT_RETENTION_EMAIL";

                priority =
                    "URGENT";

                message =
                    "High-risk customers are ready for immediate retention communication.";
            }

            else if (
                risk === "Medium"
            ) {

                operation =
                    "PERSONALIZED_ENGAGEMENT";

                priority =
                    "NORMAL";

                message =
                    "Medium-risk customers are ready for personalized engagement.";
            }

            else {

                operation =
                    "LOYALTY_CAMPAIGN";

                priority =
                    "LOW";

                message =
                    "Low-risk customers are ready for loyalty benefits.";
            }


            const actions =
                customers.map(
                    customer => ({

                        customer_id:
                            customer.customer_id,

                        churn_probability:
                            customer.churn_probability,

                        risk_level:
                            customer.risk_level,

                        recommended_action:
                            customer.recommended_action,

                        operation:
                            operation,

                        priority:
                            priority,

                        status:
                            "READY"
                    })
                );


            console.log("");
            console.log(
                "RETENTION OPERATION"
            );

            console.log(
                "Operation:",
                operation
            );

            console.log(
                "Risk:",
                risk
            );

            console.log(
                "Customers:",
                customers.length
            );


            res.json({

                success: true,

                mode:
                    "DEMO",

                risk_level:
                    risk,

                total_customers:
                    customers.length,

                actions_completed:
                    actions.length,

                operation:
                    operation,

                priority:
                    priority,

                message:
                    message,

                actions:
                    actions
            });

        } catch (error) {

            console.error(
                "Retention operation error:",
                error.message
            );


            res.status(500).json({

                success: false,

                message:
                    "Retention operation failed.",

                error:
                    error.message
            });
        }
    }
);


/* ============================================================
   RETENTION ALIASES
   ------------------------------------------------------------
   These make the server compatible with the App.jsx buttons.
============================================================ */

app.post(
    "/api/retention/high-risk",
    async (req, res) => {

        req.body = {
            risk: "High"
        };

        return retentionActionHandler(
            req,
            res
        );
    }
);


app.post(
    "/api/retention/medium-risk",
    async (req, res) => {

        req.body = {
            risk: "Medium"
        };

        return retentionActionHandler(
            req,
            res
        );
    }
);


app.post(
    "/api/retention/low-risk",
    async (req, res) => {

        req.body = {
            risk: "Low"
        };

        return retentionActionHandler(
            req,
            res
        );
    }
);


/* ============================================================
   SHARED RETENTION HANDLER
============================================================ */

async function retentionActionHandler(
    req,
    res
) {

    try {

        const risk =
            req.body.risk;


        const [
            customers
        ] =
            await pool.execute(
                `
                SELECT

                    customer_id,
                    prediction,
                    churn_probability,
                    risk_level,
                    recommended_action

                FROM bank_predictions

                WHERE LOWER(risk_level) =
                    LOWER(?)

                ORDER BY
                    churn_probability DESC
                `,
                [risk]
            );


        let operation;
        let priority;
        let message;


        if (
            risk === "High"
        ) {

            operation =
                "DIRECT_RETENTION_EMAIL";

            priority =
                "URGENT";

            message =
                `${customers.length} high-risk customers identified for direct retention communication.`;
        }

        else if (
            risk === "Medium"
        ) {

            operation =
                "PERSONALIZED_ENGAGEMENT";

            priority =
                "NORMAL";

            message =
                `${customers.length} medium-risk customers identified for engagement campaign.`;
        }

        else {

            operation =
                "LOYALTY_CAMPAIGN";

            priority =
                "LOW";

            message =
                `${customers.length} low-risk customers identified for loyalty campaign.`;
        }


        const actions =
            customers.map(
                customer => ({

                    customer_id:
                        customer.customer_id,

                    churn_probability:
                        customer.churn_probability,

                    risk_level:
                        customer.risk_level,

                    recommended_action:
                        customer.recommended_action,

                    operation:
                        operation,

                    priority:
                        priority,

                    status:
                        "READY"
                })
            );


        res.json({

            success: true,

            risk_level:
                risk,

            total_customers:
                customers.length,

            actions_completed:
                actions.length,

            operation:
                operation,

            priority:
                priority,

            message:
                message,

            actions:
                actions
        });

    } catch (error) {

        console.error(
            "Retention handler error:",
            error.message
        );


        res.status(500).json({

            success: false,

            message:
                "Retention operation failed.",

            error:
                error.message
        });
    }
}


/* ============================================================
   ERROR HANDLER
============================================================ */

app.use(
    (error, req, res, next) => {

        console.error(
            "Server error:",
            error.message
        );


        if (
            error.code ===
            "LIMIT_FILE_SIZE"
        ) {

            return res.status(413).json({

                success: false,

                message:
                    "CSV file is larger than 50 MB."
            });
        }


        if (
            error.message ===
            "Only CSV files are allowed."
        ) {

            return res.status(400).json({

                success: false,

                message:
                    error.message
            });
        }


        res.status(500).json({

            success: false,

            message:
                "Internal server error.",

            error:
                error.message
        });
    }
);


/* ============================================================
   404
============================================================ */

app.use(
    (req, res) => {

        res.status(404).json({

            success: false,

            message:
                `API route not found: ${req.method} ${req.originalUrl}`
        });
    }
);


/* ============================================================
   START SERVER
============================================================ */

app.listen(
    PORT,
    () => {

        console.log("");

        console.log(
            "=========================================="
        );

        console.log(
            "       BANKRETAIN AI BACKEND"
        );

        console.log(
            "=========================================="
        );

        console.log(
            `Backend : http://localhost:${PORT}`
        );

        console.log(
            `FastAPI : ${ML_URL}`
        );

        console.log(
            "MySQL   : Connected through ./db.js"
        );

        console.log(
            "=========================================="
        );

        console.log(
            "Available endpoints:"
        );

        console.log(
            "GET  /api/health"
        );

        console.log(
            "GET  /api/stats"
        );

        console.log(
            "GET  /api/customers"
        );

        console.log(
            "GET  /api/predictions"
        );

        console.log(
            "GET  /api/predictions/:risk"
        );

        console.log(
            "POST /api/bulk-predict"
        );

        console.log(
            "POST /api/predictions/import"
        );

        console.log(
            "POST /api/retention-actions"
        );

        console.log(
            "POST /api/retention/high-risk"
        );

        console.log(
            "POST /api/retention/medium-risk"
        );

        console.log(
            "POST /api/retention/low-risk"
        );

        console.log(
            "=========================================="
        );
    }
);