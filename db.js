const mysql = require("mysql2/promise");

const pool = mysql.createPool({
    host: "localhost",
    user: "root",
    password: "2005",
    database: "customer_retention",

    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

async function testConnection() {
    try {
        const connection = await pool.getConnection();

        console.log("MySQL connected successfully!");

        connection.release();

    } catch (error) {
        console.error("MySQL connection failed:");
        console.error(error.message);
    }
}

testConnection();

module.exports = pool;