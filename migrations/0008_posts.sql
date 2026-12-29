CREATE TABLE "post" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"opportunity_id" text,
	"title" text NOT NULL,
	"opens_on" date,
	"opens_time" time,
	"opens_time_zone" text,
	"closes_on" date,
	"closes_time" time,
	"closes_time_zone" text,
	"starts_on" date,
	"starts_time" time,
	"starts_time_zone" text,
	"ends_on" date,
	"ends_time" time,
	"ends_time_zone" text,
	"link" text,
	"category" text,
	"mode" text,
	"place" text,
	"description" text,
	"comparable_link" text,
	"published_at" timestamp with time zone NOT NULL,
	CONSTRAINT "post_has_a_part" CHECK ("post"."closes_on" is not null or "post"."starts_on" is not null),
	CONSTRAINT "post_window_closes" CHECK ("post"."opens_on" is null or "post"."closes_on" is not null),
	CONSTRAINT "post_event_starts" CHECK ("post"."ends_on" is null or "post"."starts_on" is not null),
	CONSTRAINT "post_opens_time" CHECK (num_nonnulls("post"."opens_time", "post"."opens_time_zone") = 0 or num_nonnulls("post"."opens_on", "post"."opens_time", "post"."opens_time_zone") = 3),
	CONSTRAINT "post_closes_time" CHECK (num_nonnulls("post"."closes_time", "post"."closes_time_zone") = 0 or num_nonnulls("post"."closes_on", "post"."closes_time", "post"."closes_time_zone") = 3),
	CONSTRAINT "post_starts_time" CHECK (num_nonnulls("post"."starts_time", "post"."starts_time_zone") = 0 or num_nonnulls("post"."starts_on", "post"."starts_time", "post"."starts_time_zone") = 3),
	CONSTRAINT "post_ends_time" CHECK (num_nonnulls("post"."ends_time", "post"."ends_time_zone") = 0 or num_nonnulls("post"."ends_on", "post"."ends_time", "post"."ends_time_zone") = 3)
);
--> statement-breakpoint
ALTER TABLE "post" ADD CONSTRAINT "post_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "post" ADD CONSTRAINT "post_opportunity_id_opportunity_id_fk" FOREIGN KEY ("opportunity_id") REFERENCES "public"."opportunity"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "post_opportunity_unique" ON "post" USING btree ("opportunity_id");--> statement-breakpoint
CREATE INDEX "post_user_id" ON "post" USING btree ("user_id","published_at");--> statement-breakpoint
CREATE INDEX "post_published_at" ON "post" USING btree ("published_at","id");--> statement-breakpoint
CREATE INDEX "post_last_day" ON "post" USING btree ((coalesce("closes_on", "ends_on", "starts_on")));--> statement-breakpoint
CREATE INDEX "post_comparable_link" ON "post" USING hash ("comparable_link");