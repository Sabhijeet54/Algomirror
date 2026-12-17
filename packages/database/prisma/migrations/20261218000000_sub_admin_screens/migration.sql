-- Sub-admin: per-sub-admin screen permissions (existing sub-admins keep the screens they have today)
ALTER TABLE "User" ADD COLUMN "subAdminScreens" TEXT[] NOT NULL DEFAULT ARRAY['dashboard', 'clients', 'strategies', 'trades']::TEXT[];
