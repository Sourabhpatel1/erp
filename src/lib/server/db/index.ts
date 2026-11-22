import { drizzle } from "drizzle-orm/libsql";
import { DATABASE_URL } from "$app/env/private";

export const db = drizzle(DATABASE_URL);
