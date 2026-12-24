const dotenv = require('dotenv');
dotenv.config({ path: 'backend/.env' });

const connectDB = require('../backend/config/db');
const app = require('../backend/app');

connectDB().catch(() => {});

module.exports = app;
