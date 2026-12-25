CREATE TABLE "catalog_role" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"industry" text NOT NULL,
	"user_id" text,
	CONSTRAINT "catalog_role_name" UNIQUE NULLS NOT DISTINCT("name","user_id")
);
--> statement-breakpoint
CREATE TABLE "catalog_skill" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"user_id" text,
	CONSTRAINT "catalog_skill_name" UNIQUE NULLS NOT DISTINCT("name","user_id")
);
--> statement-breakpoint
CREATE TABLE "role_skill" (
	"role_id" integer NOT NULL,
	"skill_id" integer NOT NULL,
	CONSTRAINT "role_skill_role_id_skill_id_pk" PRIMARY KEY("role_id","skill_id")
);
--> statement-breakpoint
CREATE TABLE "user_role" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"role" text NOT NULL,
	"industry" text DEFAULT '' NOT NULL,
	"skills" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"is_primary" boolean DEFAULT false NOT NULL,
	CONSTRAINT "user_role_name" UNIQUE("user_id","role")
);
--> statement-breakpoint
ALTER TABLE "interview" ADD COLUMN "config" jsonb;--> statement-breakpoint
ALTER TABLE "profile" ADD COLUMN "goals" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "catalog_role" ADD CONSTRAINT "catalog_role_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "catalog_skill" ADD CONSTRAINT "catalog_skill_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "role_skill" ADD CONSTRAINT "role_skill_role_id_catalog_role_id_fk" FOREIGN KEY ("role_id") REFERENCES "public"."catalog_role"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "role_skill" ADD CONSTRAINT "role_skill_skill_id_catalog_skill_id_fk" FOREIGN KEY ("skill_id") REFERENCES "public"."catalog_skill"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_role" ADD CONSTRAINT "user_role_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;