ALTER TABLE "articles" ADD COLUMN "popularity" integer;--> statement-breakpoint
CREATE INDEX "articles_source_id_popularity_idx" ON "articles" USING btree ("source_id","popularity") WHERE "articles"."popularity" is not null;--> statement-breakpoint
ALTER TABLE "articles" ADD CONSTRAINT "articles_popularity_check" CHECK ("articles"."popularity" >= 0);