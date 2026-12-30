CREATE TABLE "Translation" (
    "sourceHash" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Translation_pkey" PRIMARY KEY ("sourceHash")
);

CREATE INDEX "Translation_createdAt_idx" ON "Translation"("createdAt");
