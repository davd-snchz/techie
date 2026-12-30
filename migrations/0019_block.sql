ALTER TABLE "upvote" ADD COLUMN "counts" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "blocked_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "block_read_at" timestamp with time zone;--> statement-breakpoint
CREATE INDEX "user_blocked" ON "user" USING btree ("id") WHERE "user"."blocked_at" is not null;--> statement-breakpoint
-- Written by hand: `post.upvotes` is the number of its rows in `upvote` that count, whoever writes them.
CREATE OR REPLACE FUNCTION "public"."count_upvote"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
	IF TG_OP <> 'INSERT' AND OLD."counts" THEN
		UPDATE "public"."post" SET "upvotes" = "upvotes" - 1 WHERE "id" = OLD."post_id";
	END IF;
	IF TG_OP <> 'DELETE' AND NEW."counts" THEN
		UPDATE "public"."post" SET "upvotes" = "upvotes" + 1 WHERE "id" = NEW."post_id";
	END IF;
	RETURN NULL;
END;
$$;--> statement-breakpoint
CREATE TRIGGER "upvote_counts_changed" AFTER UPDATE OF "counts" ON "public"."upvote" FOR EACH ROW WHEN (OLD."counts" <> NEW."counts") EXECUTE FUNCTION "public"."count_upvote"();
