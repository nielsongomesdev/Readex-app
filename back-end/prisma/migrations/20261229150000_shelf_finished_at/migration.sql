ALTER TABLE "UserBook" ADD COLUMN "finishedAt" TIMESTAMP(3);

UPDATE "UserBook" SET "finishedAt" = "updatedAt" WHERE "status" = 'Lido';
