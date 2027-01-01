-- Welle W6 P11: Ausgaben. Kosten je Aufgabe und je Einkauf, freiwillig in Cent.
ALTER TABLE "Task" ADD COLUMN "costCents" INTEGER;
ALTER TABLE "ShoppingItem" ADD COLUMN "costCents" INTEGER;
