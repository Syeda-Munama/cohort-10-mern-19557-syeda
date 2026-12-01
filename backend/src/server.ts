
import "dotenv/config";

import mongoose from "mongoose";
import app from "./app";
import logger from "./utils/logger";
import connectDB from "./config/db";

const PORT = Number(process.env.PORT) || 5000;

let server: ReturnType<typeof app.listen> | null = null;
let isShuttingDown = false;
let isDatabaseConnected = false;

const startServer = async (): Promise<void> => {
  try {
    // Connect to MongoDB before starting Express
    await connectDB();
    isDatabaseConnected = true;

    // Do not start Express if shutdown was requested
    // while MongoDB was connecting.
    if (isShuttingDown) {
      await mongoose.disconnect();
      isDatabaseConnected = false;
      return;
    }

    server = app.listen(PORT);

    // Log success only after the server starts listening.
    server.once("listening", () => {
      if (isShuttingDown) {
        server?.close((error) => {
          if (error) {
            logger.error({ err: error }, "Error closing HTTP server");
            process.exitCode = 1;
          }
        });
        return;
      }

      logger.info(`Server is running on port ${PORT}`);
    });

    // Handle errors such as EADDRINUSE.
    server.on("error", (error) => {
      logger.error({ err: error }, "HTTP server failed to start");
      process.exitCode = 1;
      void shutdown("HTTP_SERVER_ERROR");
    });
  } catch (error) {
    logger.error({ err: error }, "Failed to start server");
    process.exitCode = 1;
  }
};

const shutdown = async (signal: string): Promise<void> => {
  // Prevent multiple shutdown operations.
  if (isShuttingDown) {
    return;
  }

  isShuttingDown = true;

  logger.info(`${signal} received. Shutting down server...`);

  try {
    // Close the HTTP server before disconnecting MongoDB.
    if (server?.listening) {
      await new Promise<void>((resolve) => {
        server!.close((error) => {
          if (error) {
            logger.error({ err: error }, "Error during server shutdown");
            process.exitCode = 1;
          } else {
            logger.info("HTTP server closed successfully");
          }

          resolve();
        });
      });
    }

    // Close MongoDB after the HTTP server.
    if (isDatabaseConnected) {
      await mongoose.disconnect();
      isDatabaseConnected = false;
      logger.info("MongoDB connection closed successfully");
    }
  } catch (error) {
    logger.error({ err: error }, "Error during application shutdown");
    process.exitCode = 1;
  }
};

// Handle operating system shutdown signals.
process.on("SIGTERM", () => {
  void shutdown("SIGTERM");
});

process.on("SIGINT", () => {
  void shutdown("SIGINT");
});

// Start the application.
void startServer();
