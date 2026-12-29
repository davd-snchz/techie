ALTER TABLE "opportunity" ADD COLUMN "added_by_ai_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "opportunity" ADD COLUMN "added_by_ai_name" text;--> statement-breakpoint
ALTER TABLE "opportunity" ADD CONSTRAINT "opportunity_added_by_ai" CHECK ("opportunity"."added_by_ai_name" is null or "opportunity"."added_by_ai_at" is not null);