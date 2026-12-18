BEGIN;
SET LOCAL lock_timeout = '3s';
CREATE TABLE "MeetingDocument" (
  "meetingId" TEXT PRIMARY KEY REFERENCES "Meeting"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "body" TEXT NOT NULL,
  "version" INTEGER NOT NULL DEFAULT 1,
  "approvedAt" TIMESTAMP(3),
  "template" TEXT,
  "lockedAt" TIMESTAMP(3),
  "deck" BYTEA
);
CREATE TABLE "AiBudget" (
  "key" TEXT PRIMARY KEY,
  "used" INTEGER NOT NULL
);
COMMIT;
