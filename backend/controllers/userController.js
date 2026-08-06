import asyncHandler from "express-async-handler";
import User from "./../models/userModel.js";
import Result from "./../models/resultModel.js";
import generateToken from "../utils/generateToken.js";

// Shared shape for a safe public user object (no password).
const publicUserFields = (user) => ({
  _id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  studentId: user.studentId || "",
  profilePic: user.profilePic || "",
  status: user.status || "active",
  createdAt: user.createdAt,
  updatedAt: user.updatedAt,
  lastLogin: user.lastLogin || null,
});

const authUser = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email });

  if (user && (await user.matchPassword(password))) {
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
  const { name, email, password, role, studentId } = req.body;

  const userExist = await User.findOne({ email });

  if (userExist) {
    res.status(400);
    throw new Error("User Already Exists");
  }

  const user = await User.create({
    name,
    email,
    password,
    role,
    studentId: studentId || "",
  });

  if (user) {
    generateToken(res, user._id);

    res.status(201).json({
      ...publicUserFields(user),
      message: "User Successfully created with role: " + user.role,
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

export {
  authUser,
  registerUser,
  logoutUser,
  getUserProfile,
  updateUserProfile,
};
