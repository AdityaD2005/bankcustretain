const nodemailer = require("nodemailer");


// =====================================================
// EMAIL CONFIGURATION
// =====================================================

const EMAIL_MODE =
    process.env.EMAIL_MODE || "demo";


// =====================================================
// SMTP TRANSPORTER
// =====================================================

let transporter = null;

if (EMAIL_MODE === "live") {

    transporter = nodemailer.createTransport({

        host:
            process.env.SMTP_HOST,

        port:
            Number(
                process.env.SMTP_PORT || 587
            ),

        secure: false,

        auth: {

            user:
                process.env.SMTP_USER,

            pass:
                process.env.SMTP_PASSWORD

        }

    });

}


// =====================================================
// HIGH RISK EMAIL
// =====================================================

async function sendHighRiskEmail(
    customer
) {

    const email =
        customer.email ||
        customer.Email ||
        customer.email_address ||
        customer.EmailAddress;


    if (!email) {

        return {

            success: false,

            status:
                "EMAIL_NOT_AVAILABLE",

            message:
                "Customer email address not available."

        };

    }


    const subject =
        "Important: Exclusive Banking Benefit Available";


    const html = `

        <div style="
            font-family: Arial, sans-serif;
            max-width: 600px;
            margin: auto;
            border: 1px solid #ddd;
            border-radius: 10px;
            padding: 30px;
        ">

            <h2 style="color:#0b3159;">
                Your Bank
            </h2>

            <h3>
                An exclusive benefit has been prepared for you
            </h3>

            <p>
                Dear Customer,
            </p>

            <p>
                We value your relationship with our bank.
                Based on your banking relationship, we have
                prepared a personalized benefit for you.
            </p>

            <p>
                Please contact your relationship manager
                to learn more about the available benefits.
            </p>

            <p>
                Thank you for banking with us.
            </p>

            <hr>

            <small>
                This is a personalized customer-retention
                communication.
            </small>

        </div>

    `;


    // =================================================
    // DEMO MODE
    // =================================================

    if (EMAIL_MODE !== "live") {

        console.log(
            "DEMO EMAIL GENERATED:",
            email
        );

        return {

            success: true,

            status:
                "EMAIL_GENERATED",

            mode:
                "demo",

            recipient:
                email,

            subject:
                subject

        };

    }


    // =================================================
    // LIVE EMAIL
    // =================================================

    try {

        await transporter.sendMail({

            from:
                process.env.SMTP_USER,

            to:
                email,

            subject:
                subject,

            html:
                html

        });


        return {

            success: true,

            status:
                "EMAIL_SENT",

            mode:
                "live",

            recipient:
                email,

            subject:
                subject

        };


    } catch (error) {

        return {

            success: false,

            status:
                "EMAIL_FAILED",

            error:
                error.message

        };

    }

}


// =====================================================
// MEDIUM RISK ACTION
// =====================================================

function createMediumRiskAction(
    customer
) {

    return {

        success: true,

        status:
            "FOLLOW_UP_CREATED",

        action:
            "PERSONALIZED_ENGAGEMENT",

        priority:
            "NORMAL",

        customer_id:
            customer.customer_id,

        message:
            "Personalized engagement follow-up created."

    };

}


// =====================================================
// LOW RISK ACTION
// =====================================================

function createLowRiskAction(
    customer
) {

    return {

        success: true,

        status:
            "LOYALTY_CAMPAIGN_CREATED",

        action:
            "LOYALTY_BENEFIT",

        priority:
            "LOW",

        customer_id:
            customer.customer_id,

        message:
            "Customer added to loyalty benefit campaign."

    };

}


module.exports = {

    sendHighRiskEmail,

    createMediumRiskAction,

    createLowRiskAction

};