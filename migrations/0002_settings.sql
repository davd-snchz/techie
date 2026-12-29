ALTER TABLE "user" ADD COLUMN "day_or_night" text DEFAULT 'by-view' NOT NULL;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "declined_time_zones" text[] DEFAULT '{}' NOT NULL;