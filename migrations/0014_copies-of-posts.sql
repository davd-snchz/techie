ALTER TABLE "opportunity" ADD COLUMN "added_from_feed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "opportunity" ADD COLUMN "post_id" text;--> statement-breakpoint
ALTER TABLE "opportunity" ADD COLUMN "text_from_feed" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "opportunity" ADD CONSTRAINT "opportunity_post_id_post_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."post"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "opportunity_post_unique" ON "opportunity" USING btree ("post_id","user_id");--> statement-breakpoint
ALTER TABLE "opportunity" ADD CONSTRAINT "opportunity_from_feed" CHECK (("opportunity"."post_id" is null or "opportunity"."added_from_feed_at" is not null) and ("opportunity"."added_from_feed_at" is null or "opportunity"."text_from_feed"));