import express from "express";
import {
  authUser,
  getUserProfile,
  logoutUser,
  registerUser,
  updateUserProfile,
  getPendingStudents,
  approveStudent,
  blockStudent,
} from "../controllers/userController.js";
import { protect, requireTeacher } from "../middleware/authMiddleware.js";
import { createExam, getExams } from "../controllers/examController.js";
const userRoutes = express.Router();
userRoutes.post("/", registerUser);
userRoutes.post("/auth", authUser);
userRoutes.post("/logout", logoutUser);
userRoutes.post("/register", registerUser);
// protecting profile route using auth middleware protect
userRoutes
  .route("/profile")
  .get(protect, getUserProfile)
  .put(protect, updateUserProfile);
// Teacher-only student approval endpoints
userRoutes.get("/students/pending", protect, requireTeacher, getPendingStudents);
userRoutes.put("/students/:id/approve", protect, requireTeacher, approveStudent);
userRoutes.put("/students/:id/block", protect, requireTeacher, blockStudent);

export default userRoutes;
