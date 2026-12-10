CREATE TABLE "support_api_usage" (
	"period" varchar(7) PRIMARY KEY NOT NULL,
	"count" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "supporters" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"source" varchar(16) DEFAULT 'apoiase' NOT NULL,
	"tier" varchar(16),
	"paid_cents" integer DEFAULT 0 NOT NULL,
	"paid_period" varchar(7),
	"checked_at" timestamp with time zone NOT NULL,
	"attempts" smallint DEFAULT 0 NOT NULL,
	"attempts_period" varchar(7),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "supporters" ADD CONSTRAINT "supporters_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;