-- Zusätzliche Indizes für die häufigsten Abfragen (gemessen in Phase 1).
CREATE INDEX "TaskCompletion_completedOn_idx" ON "TaskCompletion"("completedOn");
CREATE INDEX "TaskCompletion_status_reportedAt_idx" ON "TaskCompletion"("status", "reportedAt");
CREATE INDEX "TaskOwner_personId_idx" ON "TaskOwner"("personId");
CREATE INDEX "MealIngredient_mealCardId_sortOrder_idx" ON "MealIngredient"("mealCardId", "sortOrder");
CREATE INDEX "Task_archivedAt_deletedAt_sortOrder_idx" ON "Task"("archivedAt", "deletedAt", "sortOrder");
