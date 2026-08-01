-- CreateTable
CREATE TABLE "copy_variants" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "slot_id" TEXT NOT NULL,
    "variant" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "isWinner" BOOLEAN NOT NULL DEFAULT false,
    "ctr" REAL,
    "impressions" INTEGER NOT NULL DEFAULT 0,
    "clicks" INTEGER NOT NULL DEFAULT 0,
    "posted_at" DATETIME,
    "post_id" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "copy_variants_slot_id_fkey" FOREIGN KEY ("slot_id") REFERENCES "content_slots" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "copy_variants_slot_id_variant_key" ON "copy_variants"("slot_id", "variant");
