CREATE TYPE "public"."secret_kind" AS ENUM('text', 'file');--> statement-breakpoint
CREATE TABLE "secrets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" uuid NOT NULL,
	"kind" "secret_kind" NOT NULL,
	"ciphertext" "bytea",
	"iv" "bytea" NOT NULL,
	"auth_tag" "bytea" NOT NULL,
	"file_name" text,
	"mime_type" text,
	"size_bytes" integer NOT NULL,
	"passphrase_salt" text,
	"passphrase_hash" text,
	"max_attempts" integer DEFAULT 5 NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"purged_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "secrets_file_fields" CHECK (("secrets"."kind" = 'file') = ("secrets"."file_name" IS NOT NULL)
        AND ("secrets"."kind" = 'file') = ("secrets"."mime_type" IS NOT NULL)),
	CONSTRAINT "secrets_passphrase_pair" CHECK (("secrets"."passphrase_salt" IS NULL) = ("secrets"."passphrase_hash" IS NULL)),
	CONSTRAINT "secrets_purge_state" CHECK (("secrets"."ciphertext" IS NULL) = ("secrets"."purged_at" IS NOT NULL)),
	CONSTRAINT "secrets_size_bytes" CHECK ("secrets"."size_bytes" >= 0),
	CONSTRAINT "secrets_max_attempts" CHECK ("secrets"."max_attempts" >= 1)
);
--> statement-breakpoint
ALTER TABLE "secrets" ADD CONSTRAINT "secrets_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "secrets_expires_at_idx" ON "secrets" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "secrets_owner_id_idx" ON "secrets" USING btree ("owner_id");