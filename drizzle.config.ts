import { defineConfig } from "drizzle-kit";

export default defineConfig({
  out: "./drizzle",
  schema: "./src/lib/server/db/schemas/*.ts",
  dialect: "sqlite",
  dbCredentials: {
    url: "file:/src/data/app.sqlite",
  },
});
