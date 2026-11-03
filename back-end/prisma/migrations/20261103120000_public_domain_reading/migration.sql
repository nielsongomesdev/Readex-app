-- CreateTable
CREATE TABLE "ReadingText" (
    "bookId" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "externalId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "pageCount" INTEGER NOT NULL,
    "pages" JSONB NOT NULL,
    "sourceUrl" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReadingText_pkey" PRIMARY KEY ("bookId")
);

-- CreateTable
CREATE TABLE "ReadingLookup" (
    "bookId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "provider" TEXT,
    "externalId" TEXT,
    "checkedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReadingLookup_pkey" PRIMARY KEY ("bookId")
);

