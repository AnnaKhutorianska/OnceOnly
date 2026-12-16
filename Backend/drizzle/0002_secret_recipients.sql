CREATE TABLE "secret_recipients" (
	"secret_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"read_at" timestamp with time zone,
	"failed_attempts" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "secret_recipients_secret_id_user_id_pk" PRIMARY KEY("secret_id","user_id"),
	CONSTRAINT "secret_recipients_failed_attempts" CHECK ("secret_recipients"."failed_attempts" >= 0)
);
--> statement-breakpoint
ALTER TABLE "secret_recipients" ADD CONSTRAINT "secret_recipients_secret_id_secrets_id_fk" FOREIGN KEY ("secret_id") REFERENCES "public"."secrets"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "secret_recipients" ADD CONSTRAINT "secret_recipients_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "secret_recipients_user_id_idx" ON "secret_recipients" USING btree ("user_id");