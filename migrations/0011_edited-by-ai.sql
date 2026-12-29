ALTER TABLE "opportunity" ADD COLUMN "edited_by_ai_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "opportunity" ADD COLUMN "edited_by_ai_name" text;--> statement-breakpoint
ALTER TABLE "opportunity" ADD CONSTRAINT "opportunity_edited_by_ai" CHECK ("opportunity"."edited_by_ai_name" is null or "opportunity"."edited_by_ai_at" is not null);