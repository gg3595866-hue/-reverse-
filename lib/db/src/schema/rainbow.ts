import { pgTable, text, serial, timestamp, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const rainbowTable = pgTable("rainbow_entries", {
  id: serial("id").primaryKey(),
  plaintext: text("plaintext").notNull(),
  digest: text("digest").notNull().unique(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertRainbowSchema = createInsertSchema(rainbowTable).omit({ id: true, createdAt: true });
export type InsertRainbow = z.infer<typeof insertRainbowSchema>;
export type Rainbow = typeof rainbowTable.$inferSelect;
