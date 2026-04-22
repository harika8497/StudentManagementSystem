// ─────────────────────────────────────────
// db.js — MySQL Database Connection
// Connects Node.js to your MySQL database
// ─────────────────────────────────────────

const mysql = require('mysql2');

const db = mysql.createConnection({
  host     : 'localhost',
  port     : 3306,
  user     : 'root',
  password : 'Harii@2006', // 👈 change this to your MySQL password
  database : 'sms_db'
});

db.connect((err) => {
  if (err) {
    console.error('❌ MySQL Connection Failed:', err.message);
    return;
  }
  console.log('✅ MySQL Connected Successfully!');
});

module.exports = db;
