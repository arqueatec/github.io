CREATE TABLE "confinements" (
	"id" serial PRIMARY KEY NOT NULL,
	"client_ref" uuid,
	"animal_id" integer NOT NULL,
	"start_date" date NOT NULL,
	"start_weight_g" integer,
	"target_weight_g" integer,
	"end_date" date,
	"end_weight_g" integer,
	"notes" text,
	"created_by" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "confinements_client_ref_unique" UNIQUE("client_ref")
);
--> statement-breakpoint
ALTER TABLE "confinements" ADD CONSTRAINT "confinements_animal_id_animals_id_fk" FOREIGN KEY ("animal_id") REFERENCES "public"."animals"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "confinements" ADD CONSTRAINT "confinements_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "confinements_animal_idx" ON "confinements" USING btree ("animal_id");--> statement-breakpoint
CREATE UNIQUE INDEX "confinements_one_open" ON "confinements" USING btree ("animal_id") WHERE "confinements"."end_date" is null;