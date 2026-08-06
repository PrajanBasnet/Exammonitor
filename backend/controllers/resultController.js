import asyncHandler from "express-async-handler";
import Result from "../models/resultModel.js";
import Exam from "../models/examModel.js";
import Question from "../models/quesModel.js";
import CodingQuestion from "../models/codingQuestionModel.js";

// Build a map of examId (UUID) -> exam document
const buildExamMap = async () => {
  const exams = await Exam.find();
  return new Map(exams.map((exam) => [exam.examId, exam]));
};

// Build a map of examId -> total possible marks (sum of question marks)
const buildPossibleMarksMap = async () => {
  const questions = await Question.find();
  const map = new Map();
  for (const q of questions) {
    map.set(q.examId, (map.get(q.examId) || 0) + (q.ansmarks || 1));
  }
  return map;
};

// Attach display-friendly fields to a result document
const enrichResult = (result, examMap, possibleMarksMap) => {
  const exam = examMap.get(result.examId);
  const totalPossibleMarks = possibleMarksMap.get(result.examId) || 0;
  const obtainedMarks = (result.totalMarks || 0) + (result.codingMarks || 0);

  return {
    ...result.toObject(),
    examName: exam ? exam.examName : "Unknown Exam",
    totalPossibleMarks,
    obtainedMarks,
  };
};

// Gather one student's coding submissions from the shared coding-question
// documents (each holds a submittedAnswers array for every student).
const collectStudentSubmissions = (codingQuestions, userId) => {
  const userIdStr = userId?.toString?.() || userId;

  return codingQuestions.flatMap((q) =>
    (q.submittedAnswers || [])
      .filter((sub) => {
        if (!sub || !sub.userId) return false;
        const subUserId = sub.userId._id || sub.userId;
        return subUserId.toString() === userIdStr;
      })
      .map((sub) => ({
        question: q.question,
        code: sub.code,
        language: sub.language,
        status: sub.status,
        executionTime: sub.executionTime,
      }))
  );
};

// @desc    Save exam result
// @route   POST /api/results
// @access  Private
const saveResult = asyncHandler(async (req, res) => {
  const { examId, answers } = req.body;

  if (!examId || !answers) {
    res.status(400);
    throw new Error("Please provide examId and answers");
  }

  // Get all questions for this exam to calculate marks
  const questions = await Question.find({ examId });

  // Calculate marks
  let totalMarks = 0;
  let correctAnswers = 0;

  for (const question of questions) {
    const userAnswer = answers[question._id.toString()];
    if (userAnswer) {
      const correctOption = question.options.find((opt) => opt.isCorrect);
      if (correctOption && correctOption._id.toString() === userAnswer) {
        totalMarks += question.ansmarks || 1;
        correctAnswers++;
      }
    }
  }

  // Calculate percentage
  const totalQuestions = questions.length;
  const percentage =
    totalQuestions > 0 ? (correctAnswers / totalQuestions) * 100 : 0;

  // Idempotent save: one result per (exam, user). Re-submissions (finish
  // early, timer expiry, auto-submit, last question) update the existing
  // document instead of creating duplicate result rows.
  let result = await Result.findOne({ examId, userId: req.user._id });

  if (result) {
    result.answers = new Map(Object.entries(answers));
    result.totalMarks = totalMarks;
    result.percentage = percentage;
    await result.save();
  } else {
    result = await Result.create({
      examId,
      userId: req.user._id,
      answers: new Map(Object.entries(answers)),
      totalMarks,
      percentage,
      showToStudent: false, // Default to false, teacher can change this
    });
  }

  res.status(200).json({
    success: true,
    data: result,
  });
});

// @desc    Get results for a specific exam (for teachers)
// @route   GET /api/results/exam/:examId
// @access  Private
const getResultsByExamId = asyncHandler(async (req, res) => {
  const { examId } = req.params;

  // Get MCQ results
  const results = await Result.find({ examId })
    .populate("userId", "name email")
    .sort({ createdAt: -1 });

  const [examMap, possibleMarksMap] = await Promise.all([
    buildExamMap(),
    buildPossibleMarksMap(),
  ]);

  // Get coding questions and submissions
  const codingQuestions = await CodingQuestion.find({ examId });

  // Combine MCQ and coding results
  const combinedResults = results.map((result) => ({
    ...enrichResult(result, examMap, possibleMarksMap),
    codingSubmissions: collectStudentSubmissions(codingQuestions, result.userId._id),
  }));

  res.status(200).json({
    success: true,
    data: combinedResults,
  });
});

// @desc    Get results for current user
// @route   GET /api/results/user
// @access  Private
const getUserResults = asyncHandler(async (req, res) => {
  const results = await Result.find({
    userId: req.user._id,
    showToStudent: true, // Only show results that are marked as visible
  }).sort({
    createdAt: -1,
  });

  const [examMap, possibleMarksMap] = await Promise.all([
    buildExamMap(),
    buildPossibleMarksMap(),
  ]);

  // Get coding submissions for each exam
  const resultsWithCoding = await Promise.all(
    results.map(async (result) => {
      const codingQuestions = await CodingQuestion.find({
        examId: result.examId,
        "submittedAnswers.userId": req.user._id,
      }).select("question submittedAnswers");

      return {
        ...enrichResult(result, examMap, possibleMarksMap),
        codingSubmissions: collectStudentSubmissions(codingQuestions, req.user._id),
      };
    })
  );

  res.status(200).json({
    success: true,
    data: resultsWithCoding,
  });
});

// @desc    Toggle showToStudent for a result
// @route   PUT /api/results/:resultId/toggle-visibility
// @access  Private (Teacher only)
const toggleResultVisibility = asyncHandler(async (req, res) => {
  const { resultId } = req.params;

  const result = await Result.findById(resultId);
  if (!result) {
    res.status(404);
    throw new Error("Result not found");
  }

  result.showToStudent = !result.showToStudent;
  await result.save();

  res.status(200).json({
    success: true,
    data: result,
  });
});

// @desc    Get all results (for teachers)
// @route   GET /api/results/all
// @access  Private (Teacher only)
const getAllResults = asyncHandler(async (req, res) => {
  // Check if user is a teacher
  if (req.user.role !== "teacher") {
    res.status(403);
    throw new Error("Not authorized to view all results");
  }

  const results = await Result.find()
    .populate("userId", "name email")
    .sort({ createdAt: -1 });

  const [examMap, possibleMarksMap] = await Promise.all([
    buildExamMap(),
    buildPossibleMarksMap(),
  ]);

  // Get coding questions and submissions
  const codingQuestions = await CodingQuestion.find();

  // Combine MCQ and coding results
  const combinedResults = results.map((result) => ({
    ...enrichResult(result, examMap, possibleMarksMap),
    codingSubmissions: collectStudentSubmissions(codingQuestions, result.userId._id),
  }));

  res.status(200).json({
    success: true,
    data: combinedResults,
  });
});

export {
  saveResult,
  getResultsByExamId,
  getUserResults,
  toggleResultVisibility,
  getAllResults,
};
