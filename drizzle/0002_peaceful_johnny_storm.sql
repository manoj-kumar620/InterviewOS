CREATE TABLE "interview" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"type" text NOT NULL,
	"language" text NOT NULL,
	"difficulty" text NOT NULL,
	"plan" jsonb NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"finished" boolean DEFAULT false NOT NULL,
	"report" jsonb,
	"overall_score" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ended_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "turn" (
	"id" serial PRIMARY KEY NOT NULL,
	"interview_id" text NOT NULL,
	"seq" integer NOT NULL,
	"speaker" text NOT NULL,
	"text" text NOT NULL,
	"round" integer NOT NULL,
	"question" integer NOT NULL,
	"followup" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "interview" ADD CONSTRAINT "interview_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "turn" ADD CONSTRAINT "turn_interview_id_interview_id_fk" FOREIGN KEY ("interview_id") REFERENCES "public"."interview"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "interview_user_idx" ON "interview" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "turn_seq_idx" ON "turn" USING btree ("interview_id","seq");