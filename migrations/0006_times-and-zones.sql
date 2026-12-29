ALTER TABLE "opportunity" ADD COLUMN "opens_time" time;--> statement-breakpoint
ALTER TABLE "opportunity" ADD COLUMN "opens_time_zone" text;--> statement-breakpoint
ALTER TABLE "opportunity" ADD COLUMN "closes_time" time;--> statement-breakpoint
ALTER TABLE "opportunity" ADD COLUMN "closes_time_zone" text;--> statement-breakpoint
ALTER TABLE "opportunity" ADD COLUMN "starts_time" time;--> statement-breakpoint
ALTER TABLE "opportunity" ADD COLUMN "starts_time_zone" text;--> statement-breakpoint
ALTER TABLE "opportunity" ADD COLUMN "ends_time" time;--> statement-breakpoint
ALTER TABLE "opportunity" ADD COLUMN "ends_time_zone" text;--> statement-breakpoint
ALTER TABLE "opportunity" ADD CONSTRAINT "opportunity_opens_time" CHECK (num_nonnulls("opportunity"."opens_time", "opportunity"."opens_time_zone") = 0 or num_nonnulls("opportunity"."opens_on", "opportunity"."opens_time", "opportunity"."opens_time_zone") = 3);--> statement-breakpoint
ALTER TABLE "opportunity" ADD CONSTRAINT "opportunity_closes_time" CHECK (num_nonnulls("opportunity"."closes_time", "opportunity"."closes_time_zone") = 0 or num_nonnulls("opportunity"."closes_on", "opportunity"."closes_time", "opportunity"."closes_time_zone") = 3);--> statement-breakpoint
ALTER TABLE "opportunity" ADD CONSTRAINT "opportunity_starts_time" CHECK (num_nonnulls("opportunity"."starts_time", "opportunity"."starts_time_zone") = 0 or num_nonnulls("opportunity"."starts_on", "opportunity"."starts_time", "opportunity"."starts_time_zone") = 3);--> statement-breakpoint
ALTER TABLE "opportunity" ADD CONSTRAINT "opportunity_ends_time" CHECK (num_nonnulls("opportunity"."ends_time", "opportunity"."ends_time_zone") = 0 or num_nonnulls("opportunity"."ends_on", "opportunity"."ends_time", "opportunity"."ends_time_zone") = 3);