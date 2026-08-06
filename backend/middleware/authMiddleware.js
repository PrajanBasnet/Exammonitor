import jwt from "jsonwebtoken";
import asyncHandler from "express-async-handler";
import User from "../models/userModel.js";

const protect = asyncHandler(async (req, res, next) => {
  // because of cookie parser we able to use this here
  let token = req.cookies.jwt;

  // cookie present
  if (token) {
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      // this userID come from generate token
      // when we use jwt.sign we pass payload as userId and now we can access it here
      // this user will contain full bj including password we dont want to send it so we
      // remove it using -passowrd
      req.user = await User.findById(decoded.userId).select("-password");
    } catch (error) {
      res.status(401);
      throw new Error("Not Authorized , Invalid Token ");
    }
  } else {
    // no token present
    res.status(401);
    throw new Error("Not Authorized , no Token ");
  }

  if (!req.user) {
    res.status(401);
    throw new Error("Not Authorized , User not found ");
  }

  // Pending accounts cannot use the system until a teacher approves them.
  // Blocked accounts are locked out even with a still-valid cookie.
  if (req.user.status === "pending") {
    res.cookie("jwt", "", {
      httpOnly: true,
      secure: true,
      sameSite: "None",
      expires: new Date(0),
    });
    res.status(403);
    throw new Error("Not Authorized , Account pending approval ");
  }
  if (req.user.status === "blocked") {
    res.cookie("jwt", "", {
      httpOnly: true,
      secure: true,
      sameSite: "None",
      expires: new Date(0),
    });
    res.status(403);
    throw new Error("Not Authorized , Account blocked ");
  }

  next();
});

// Restricts a protected route to teacher accounts only.
const requireTeacher = asyncHandler(async (req, res, next) => {
  if (!req.user) {
    res.status(401);
    throw new Error("Not Authorized , no Token ");
  }
  if (req.user.role !== "teacher") {
    res.status(403);
    throw new Error("Not Authorized , Teacher only ");
  }
  next();
});

export { protect, requireTeacher };
