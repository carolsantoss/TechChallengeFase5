-- DropForeignKey
ALTER TABLE "status_history" DROP CONSTRAINT "status_history_changed_by_id_fkey";

-- AddForeignKey
ALTER TABLE "status_history" ADD CONSTRAINT "status_history_changed_by_id_fkey" FOREIGN KEY ("changed_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
