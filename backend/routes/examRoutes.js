import express from "express";

import { protect, requireTeacher } from "../middleware/authMiddleware.js";
import {
  createExam,
  DeleteExamById,
  getExams,
} from "../controllers/examController.js";
import {
  createQuestion,
  getQuestionsByExamId,
} from "../controllers/quesController.js";
import {
  getCheatingLogsByExamId,
  saveCheatingLog,
  saveTabSwitchEvent,
} from "../controllers/cheatingLogController.js";
const examRoutes = express.Router();

// protecting Exam route using auth middleware protect /api/users/
examRoutes.route("/exam").get(protect, getExams).post(protect, requireTeacher, createExam);
examRoutes
  .route("/exam/questions")
  .post(protect, requireTeacher, createQuestion);
examRoutes.route("/exam/questions/:examId").get(protect, getQuestionsByExamId);
examRoutes.route("/cheatingLogs/tab-switch").post(protect, saveTabSwitchEvent);
examRoutes.route("/cheatingLogs/:examId").get(protect, requireTeacher, getCheatingLogsByExamId);
examRoutes.route("/cheatingLogs/").post(protect, saveCheatingLog);
examRoutes.route("/exam/:examId").post(protect, requireTeacher, DeleteExamById);

export default examRoutes;
