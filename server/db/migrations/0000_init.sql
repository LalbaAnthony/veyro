-- Added by hand: drizzle-kit does not manage extensions. unaccent is used to compute search_vector.
CREATE EXTENSION IF NOT EXISTS unaccent;
--> statement-breakpoint
CREATE TABLE "articles" (
	"id" text PRIMARY KEY NOT NULL,
	"url" text NOT NULL,
	"discussion_url" text,
	"source_id" text NOT NULL,
	"language" text NOT NULL,
	"title" text NOT NULL,
	"excerpt" text,
	"published_at" timestamp with time zone NOT NULL,
	"collected_at" timestamp with time zone DEFAULT now() NOT NULL,
	"match_text" text NOT NULL,
	"search_vector" "tsvector" NOT NULL,
	CONSTRAINT "articles_language_check" CHECK ("articles"."language" IN ('fr', 'en')),
	CONSTRAINT "articles_title_length_check" CHECK (char_length("articles"."title") <= 300),
	CONSTRAINT "articles_excerpt_length_check" CHECK (char_length("articles"."excerpt") <= 500)
);
--> statement-breakpoint
CREATE TABLE "source_states" (
	"source_id" text PRIMARY KEY NOT NULL,
	"last_attempt_at" timestamp with time zone,
	"last_success_at" timestamp with time zone,
	"next_allowed_at" timestamp with time zone,
	"etag" text,
	"last_modified" text,
	"consecutive_failures" integer DEFAULT 0 NOT NULL,
	"last_error" text
);
--> statement-breakpoint
CREATE INDEX "articles_published_at_id_idx" ON "articles" USING btree ("published_at" DESC NULLS LAST,"id");--> statement-breakpoint
CREATE INDEX "articles_source_id_published_at_idx" ON "articles" USING btree ("source_id","published_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "articles_search_vector_idx" ON "articles" USING gin ("search_vector");