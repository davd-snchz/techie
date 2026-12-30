CREATE TABLE "notice" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "notice_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"user_id" text NOT NULL,
	"post_title" text NOT NULL,
	"reason" text NOT NULL,
	"words" text,
	"created_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "report" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "report_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"user_id" text NOT NULL,
	"post_id" text,
	"seen_edits" integer NOT NULL,
	"reason" text NOT NULL,
	"words" text,
	"reported_at" timestamp with time zone NOT NULL,
	"dismissed_edits" integer
);
--> statement-breakpoint
ALTER TABLE "post" ADD COLUMN "edits" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "administrator" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "notice" ADD CONSTRAINT "notice_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "report" ADD CONSTRAINT "report_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "report" ADD CONSTRAINT "report_post_id_post_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."post"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "notice_user_id" ON "notice" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "report_waiting_unique" ON "report" USING btree ("post_id","user_id") WHERE "report"."dismissed_edits" is null;--> statement-breakpoint
CREATE INDEX "report_post_id" ON "report" USING btree ("post_id");--> statement-breakpoint
CREATE INDEX "report_user_id" ON "report" USING btree ("user_id","reported_at");