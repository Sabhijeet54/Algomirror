-- Multi-brand: each user and website enquiry belongs to a brand (sanchay, silverline).
ALTER TABLE "User" ADD COLUMN "brand" TEXT NOT NULL DEFAULT 'sanchay';
ALTER TABLE "Enquiry" ADD COLUMN "brand" TEXT NOT NULL DEFAULT 'sanchay';
