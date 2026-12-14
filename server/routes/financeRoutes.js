import express from "express";
import protect from "../middlewares/authMiddleware.js";
import {
  getTransactions,
  createTransaction,
  updateTransaction,
  deleteTransaction,
  getSummary,
} from "../controllers/financeController.js";

const router = express.Router();

router.use(protect);

router.get("/summary", getSummary);
router.route("/transactions").get(getTransactions).post(createTransaction);
router.route("/transactions/:id").patch(updateTransaction).delete(deleteTransaction);

export default router;
