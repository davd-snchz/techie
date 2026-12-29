CREATE TABLE "opportunity" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"title" text NOT NULL,
	"status" text NOT NULL,
	"opens_on" date,
	"closes_on" date,
	"starts_on" date,
	"ends_on" date,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	CONSTRAINT "opportunity_has_a_part" CHECK ("opportunity"."closes_on" is not null or "opportunity"."starts_on" is not null),
	CONSTRAINT "opportunity_window_closes" CHECK ("opportunity"."opens_on" is null or "opportunity"."closes_on" is not null),
	CONSTRAINT "opportunity_event_starts" CHECK ("opportunity"."ends_on" is null or "opportunity"."starts_on" is not null)
);
--> statement-breakpoint
ALTER TABLE "opportunity" ADD CONSTRAINT "opportunity_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "opportunity_user_id" ON "opportunity" USING btree ("user_id");