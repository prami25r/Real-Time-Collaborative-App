import "dotenv/config";

export const config = {
  port: Number(process.env.PORT || 4000),
  databaseUrl: process.env.DATABASE_URL || "",
  corsOrigins: (process.env.CORS_ORIGINS || "http://localhost:3000")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean),
  nodeEnv: process.env.NODE_ENV || "development",
};

if (!config.databaseUrl) {
  throw new Error("DATABASE_URL is required");
}
