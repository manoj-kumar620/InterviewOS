CREATE TABLE "attempt" (
	"id" serial PRIMARY KEY NOT NULL,
	"interview_id" text NOT NULL,
	"round" integer NOT NULL,
	"question" integer NOT NULL,
	"answer" text NOT NULL,
	"original" text,
	"review" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "attempt" ADD CONSTRAINT "attempt_interview_id_interview_id_fk" FOREIGN KEY ("interview_id") REFERENCES "public"."interview"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "attempt_question_idx" ON "attempt" USING btree ("interview_id","round","question");