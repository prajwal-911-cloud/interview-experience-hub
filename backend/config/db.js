const mongoose = require('mongoose');

let isConnecting = false;

async function connectDB() {
  if (mongoose.connection.readyState === 1) return mongoose.connection;
  if (mongoose.connection.readyState === 2 || isConnecting) return mongoose.connection;

  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI is required');

  isConnecting = true;
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 15000, maxPoolSize: 10 });
    console.log('MongoDB connected');
    return mongoose.connection;
  } catch (error) {
    console.error('MongoDB connection failed');
    throw error;
  } finally {
    isConnecting = false;
  }
}

module.exports = connectDB;
