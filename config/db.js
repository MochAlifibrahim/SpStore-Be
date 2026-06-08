const mysql = require("mysql2");

const db = mysql.createPool({
    host: 'localhost',
    port: 3308,
    user: 'root',
    password: '',
    database: 'spstore',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

db.getConnection((err, connection) => {
    if(err){
        console.log("Database connection failed!");
        console.log("Error:", err.message);
    } else {
        console.log("Database connected successfully!");
        connection.release();
    }
});

module.exports = db.promise();