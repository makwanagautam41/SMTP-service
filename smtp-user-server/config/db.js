import mongoose from "mongoose";

let pendingConnection = null;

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
    .connect(mongoUri)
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
