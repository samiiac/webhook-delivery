/*
  Warnings:

  - You are about to drop the column `Attempt` on the `EventLog` table. All the data in the column will be lost.
  - Added the required column `attempt` to the `EventLog` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "EventLog" DROP COLUMN "Attempt",
ADD COLUMN     "attempt" INTEGER NOT NULL;
