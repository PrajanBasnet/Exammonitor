import asyncHandler from "express-async-handler";
import User from "./../models/userModel.js";
import Result from "./../models/resultModel.js";
import generateToken from "../utils/generateToken.js";

// Shared shape for a safe public user object (no password, no raw descriptor).
const publicUserFields = (user) => ({
  _id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  studentId: user.studentId || "",
  profilePic: user.profilePic || "",
  facePhotoUrl: user.facePhotoUrl || "",
  hasFaceData: Array.isArray(user.faceDescriptor) && user.faceDescriptor.length > 0,
  status: user.status || "active",
  createdAt: user.createdAt,
  updatedAt: user.updatedAt,
  lastLogin: user.lastLogin || null,
});

// Accepts a face-api.js FaceRecognitionNet descriptor (128 floats) sent from
// the browser during registration. Empty/invalid input is silently dropped so
// enrollment stays optional and a broken capture can never break signup.
const normalizeFaceDescriptor = (value) => {
  if (!Array.isArray(value) || value.length === 0) return [];
  return value
    .filter((n) => typeof n === "number" && Number.isFinite(n))
    .slice(0, 128);
};

const authUser = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email });

  if (user && (await user.matchPassword(password))) {
    // Pending / blocked accounts cannot sign in.
    if (user.status === "pending") {
      res.status(403);
      throw new Error("Your account is pending teacher approval.");
    }
    if (user.status === "blocked") {
      res.status(403);
      throw new Error("Your account has been blocked.");
    }

    // Track the last successful login.
    user.lastLogin = new Date();
    await user.save();

    generateToken(res, user._id);

    res.status(200).json({
      ...publicUserFields(user),
      message: "User Successfully login with role: " + user.role,
    });
  } else {
    res.status(401);
    throw new Error("Invalid User email or password ");
  }
});

const registerUser = asyncHandler(async (req, res) => {
  const { name, email, password, role, studentId, teacherCode } = req.body;

  // Never trust a client-supplied role silently: only student/teacher are
  // valid, and the "teacher" path additionally requires the signup code.
  if (role !== "student" && role !== "teacher") {
    res.status(400);
    throw new Error("Invalid role");
  }

  const userExist = await User.findOne({ email });

  if (userExist) {
    res.status(400);
    throw new Error("User Already Exists");
  }

  if (role === "teacher") {
    if (!process.env.TEACHER_SIGNUP_KEY) {
      res.status(500);
      throw new Error("Teacher signup is not configured.");
    }
    if (!teacherCode || teacherCode !== process.env.TEACHER_SIGNUP_KEY) {
      res.status(400);
      throw new Error("Invalid teacher signup code.");
    }

    const teacher = await User.create({
      name,
      email,
      password,
      role: "teacher",
      studentId: "",
      status: "active",
    });

    if (teacher) {
      generateToken(res, teacher._id);
      res.status(201).json({
        ...publicUserFields(teacher),
        message: "Teacher account created successfully.",
      });
    } else {
      res.status(400);
      throw new Error("Invalid User Data");
    }
    return;
  }

  // Student registration requires a student ID and starts as "pending" until a
  // teacher approves the account. No token is issued for pending accounts.
  const normalizedStudentId =
    typeof studentId === "string" ? studentId.trim() : "";
  if (!normalizedStudentId) {
    res.status(400);
    throw new Error("Student ID is required for student registration.");
  }

  // Optional face enrollment used to verify the exam taker's identity.
  const faceDescriptor = normalizeFaceDescriptor(req.body.faceDescriptor);
  const facePhotoUrl =
    typeof req.body.facePhotoUrl === "string" ? req.body.facePhotoUrl.trim() : "";

  const student = await User.create({
    name,
    email,
    password,
    role: "student",
    studentId: normalizedStudentId,
    faceDescriptor,
    facePhotoUrl,
    status: "pending",
  });

  if (student) {
    res.status(201).json({
      ...publicUserFields(student),
      message: "Registration submitted. Your account is pending teacher approval.",
    });
  } else {
    res.status(400);
    throw new Error("Invalid User Data");
  }
});

const logoutUser = asyncHandler(async (req, res) => {
  res.cookie("jwt", "", {
    httpOnly: true,
    secure: true,
    sameSite: "None",
    expires: new Date(0),
  });
  res.status(200).json({ message: " User logout User" });
});

// @desc    Get logged-in user's profile
// @route   GET /api/users/profile
// @access  Private
const getUserProfile = asyncHandler(async (req, res) => {
  // req.user is populated by the protect middleware (password excluded).
  const user = req.user;

  // Derive exam stats from the results collection for this user only.
  const [totalExamsAttempted, examsCompleted] = await Promise.all([
    Result.countDocuments({ userId: user._id }),
    Result.countDocuments({ userId: user._id, showToStudent: true }),
  ]);

  res.status(200).json({
    ...publicUserFields(user),
    // The raw descriptor is only returned to the owner (this route is
    // protected by the JWT) so the browser can verify the live face.
    faceDescriptor: Array.isArray(user.faceDescriptor) ? user.faceDescriptor : [],
    stats: {
      totalExamsAttempted,
      examsCompleted,
    },
  });
});

// @desc    Update the logged-in user's profile
// @route   PUT /api/users/profile
// @access  Private
const updateUserProfile = asyncHandler(async (req, res) => {
  // Always load the user from the JWT so a user can never update another
  // user's record, even if a different _id is sent in the body.
  const user = await User.findById(req.user._id);

  if (!user) {
    res.status(404);
    throw new Error("User Not Found");
  }

  // --- Name update (only editable field for the account page) ---
  if (req.body.name !== undefined) {
    const name = typeof req.body.name === "string" ? req.body.name.trim() : "";

    if (name.length < 3 || name.length > 50) {
      res.status(400);
      throw new Error("Name must be between 3 and 50 characters");
    }

    user.name = name;
  }

  // --- Password change (only when explicitly requested) ---
  if (req.body.password) {
    if (!req.body.currentPassword) {
      res.status(400);
      throw new Error("Current password is required");
    }

    const isMatch = await user.matchPassword(req.body.currentPassword);
    if (!isMatch) {
      res.status(400);
      throw new Error("Current password is incorrect");
    }

    if (String(req.body.password).length < 6) {
      res.status(400);
      throw new Error("New password must be at least 6 characters");
    }

    user.password = req.body.password;
  }

  // NOTE: email, role, studentId, profilePic, status and any other fields
  // sent by the client are intentionally ignored here so they can never be
  // changed through this endpoint.

  const updatedUser = await user.save();
  res.status(200).json(publicUserFields(updatedUser));
});

// @desc    List students awaiting teacher approval
// @route   GET /api/users/students/pending
// @access  Private (Teacher)
const getPendingStudents = asyncHandler(async (req, res) => {
  const students = await User.find({ role: "student", status: "pending" }).select(
    "-password"
  );
  res.status(200).json(students.map(publicUserFields));
});

// @desc    Approve a pending student account
// @route   PUT /api/users/students/:id/approve
// @access  Private (Teacher)
const approveStudent = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) {
    res.status(404);
    throw new Error("User Not Found");
  }
  if (user.role !== "student") {
    res.status(400);
    throw new Error("Only student accounts can be approved here.");
  }

  user.status = "active";
  await user.save();
  res.status(200).json({ ...publicUserFields(user), message: "Student approved." });
});

// @desc    Block a student account
// @route   PUT /api/users/students/:id/block
// @access  Private (Teacher)
const blockStudent = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) {
    res.status(404);
    throw new Error("User Not Found");
  }
  if (user.role !== "student") {
    res.status(400);
    throw new Error("Only student accounts can be blocked here.");
  }

  user.status = "blocked";
  await user.save();
  res.status(200).json({ ...publicUserFields(user), message: "Student blocked." });
});

export {
  authUser,
  registerUser,
  logoutUser,
  getUserProfile,
  updateUserProfile,
  getPendingStudents,
  approveStudent,
  blockStudent,
};
