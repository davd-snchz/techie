CREATE TABLE "upvote" (
	"user_id" text NOT NULL,
	"post_id" text NOT NULL,
	CONSTRAINT "upvote_user_id_post_id_pk" PRIMARY KEY("user_id","post_id")
);
--> statement-breakpoint
ALTER TABLE "post" ADD COLUMN "upvotes" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "upvote" ADD CONSTRAINT "upvote_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "upvote" ADD CONSTRAINT "upvote_post_id_post_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."post"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "upvote_post_id" ON "upvote" USING btree ("post_id");--> statement-breakpoint
CREATE INDEX "post_upvotes" ON "post" USING btree ("upvotes","published_at","id",(coalesce("closes_on", "ends_on", "starts_on")));--> statement-breakpoint
-- Written by hand: `post.upvotes` is the number of its rows in `upvote`, whoever adds or deletes them.
CREATE FUNCTION "public"."count_upvote"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
	IF TG_OP = 'INSERT' THEN
		UPDATE "public"."post" SET "upvotes" = "upvotes" + 1 WHERE "id" = NEW."post_id";
	ELSE
		UPDATE "public"."post" SET "upvotes" = "upvotes" - 1 WHERE "id" = OLD."post_id";
	END IF;
	RETURN NULL;
END;
$$;--> statement-breakpoint
CREATE TRIGGER "upvote_counted" AFTER INSERT OR DELETE ON "public"."upvote" FOR EACH ROW EXECUTE FUNCTION "public"."count_upvote"();
