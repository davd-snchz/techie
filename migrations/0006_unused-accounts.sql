CREATE TABLE "running_days" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"days" integer NOT NULL,
	"counted_at" timestamp with time zone NOT NULL,
	CONSTRAINT "running_days_one_row" CHECK ("running_days"."id" = 1)
);
--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "last_used_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "warned_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "warned_on_day" integer;