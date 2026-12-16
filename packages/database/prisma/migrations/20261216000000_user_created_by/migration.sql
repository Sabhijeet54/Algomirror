-- Client added by a master's sub-admin (null = added by the master).
ALTER TABLE "User" ADD COLUMN "createdById" TEXT;

CREATE INDEX "User_createdById_idx" ON "User"("createdById");
