// db.mysql.js
const mysql = require('mysql2/promise');

const MYSQL_URL = process.env.MYSQL_URL
  // Example: mysql://user:pass@localhost:3306/school
  || 'mysql://user:pass@127.0.0.1:3306/school';

let pool;

function getPool() {
  if (!pool) {
    pool = mysql.createPool(MYSQL_URL); // pooled, promise API
  }
  return pool;
}

module.exports = { getPool };

