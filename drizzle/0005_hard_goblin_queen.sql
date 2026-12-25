CREATE TABLE "ai_usage" (
	"id" serial PRIMARY KEY NOT NULL,
	"interview_id" text NOT NULL,
	"step" text NOT NULL,
	"input" integer NOT NULL,
	"output" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "ai_usage" ADD CONSTRAINT "ai_usage_interview_id_interview_id_fk" FOREIGN KEY ("interview_id") REFERENCES "public"."interview"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ai_usage_interview_idx" ON "ai_usage" USING btree ("interview_id");