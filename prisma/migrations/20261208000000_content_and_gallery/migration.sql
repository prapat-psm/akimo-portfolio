-- CreateTable
CREATE TABLE "page_contents" (
    "key" TEXT NOT NULL,
    "data" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "updatedById" TEXT,

    CONSTRAINT "page_contents_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "artworks" (
    "id" TEXT NOT NULL,
    "imageKey" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "commissionTypeId" TEXT,
    "width" INTEGER NOT NULL,
    "height" INTEGER NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "published" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "artworks_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "artworks_imageKey_key" ON "artworks"("imageKey");

-- CreateIndex
CREATE INDEX "artworks_published_sortOrder_idx" ON "artworks"("published", "sortOrder");

-- AddForeignKey
ALTER TABLE "page_contents" ADD CONSTRAINT "page_contents_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "artworks" ADD CONSTRAINT "artworks_commissionTypeId_fkey" FOREIGN KEY ("commissionTypeId") REFERENCES "commission_types"("id") ON DELETE SET NULL ON UPDATE CASCADE;

