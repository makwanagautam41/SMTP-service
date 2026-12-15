import mongoose from "mongoose";

let pendingConnection = null;

function connectionOptions() {
  const serverless = Boolean(process.env.VERCEL);
  return {
    // Vercel gives a function a short budget. Never let a bad MongoDB address
    // hold the first request for the driver's 30-second default.
    serverSelectionTimeoutMS: Number(
      process.env.MONGO_SERVER_SELECTION_TIMEOUT_MS ||
        (serverless ? 5000 : 10000),
    ),
    connectTimeoutMS: Number(process.env.MONGO_CONNECT_TIMEOUT_MS || 8000),
    socketTimeoutMS: Number(process.env.MONGO_SOCKET_TIMEOUT_MS || 45000),
    maxPoolSize: Number(
      process.env.MONGO_MAX_POOL_SIZE || (serverless ? 5 : 20),
    ),
    minPoolSize: 0,
    maxIdleTimeMS: 60000,
  };
}

export async function connectDB(uri) {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  if (pendingConnection) {
    return pendingConnection;
  }

  const mongoUri = uri || process.env.MONGO_URI;
  if (!mongoUri) {
    throw new Error("MONGO_URI is not defined in environment variables");
  }

  pendingConnection = mongoose
    .connect(mongoUri, connectionOptions())
    .then((conn) => {
      console.log("MongoDB connected");
      return conn;
    })
    .catch((err) => {
      pendingConnection = null;
      console.error("MongoDB connection error:", err);
      throw err;
    });

  return pendingConnection;
}
