import express from "express";
import dotenv from "dotenv";
import asyncHandler from "express-async-handler";
import { errorHandler, notFound } from "./middleware/errorMiddleware.js";
import connectDB from "./config/db.js";
import cookieParser from "cookie-parser";
import examRoutes from "./routes/examRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import codingRoutes from "./routes/codingRoutes.js";
import resultRoutes from "./routes/resultRoutes.js";
import { execFile } from "child_process";
import { promisify } from "util";
import fs from "fs";
import os from "os";
import path from "path";
import cors from "cors";
import { protect } from "./middleware/authMiddleware.js";
dotenv.config({ path: "./backend/.env" });
connectDB();
const app = express();
const port = process.env.PORT || 5000;

// to parse req body
app.use(express.json());
app.use(
  cors({
    origin: [
      "https://ai-proctored-system.vercel.app",
      "http://localhost:3000",
      "http://localhost:5000",
    ],
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

const execFileAsync = promisify(execFile);

// Limits that keep untrusted student code execution safe enough for a shared
// server: size-capped input, hard timeout, truncated output, isolated temp dir.
const MAX_CODE_LENGTH = 100 * 1024; // 100 KB of source code
const EXEC_TIMEOUT_MS = 5000; // kill runaway processes after 5s
const MAX_OUTPUT_BYTES = 64 * 1024; // truncate output at 64 KB
const EXEC_MAX_BUFFER = 1024 * 1024; // 1 MB internal buffer before aborting

const truncateOutput = (text) => {
  const str = text == null ? "" : String(text);
  return str.length > MAX_OUTPUT_BYTES ? str.slice(0, MAX_OUTPUT_BYTES) + "\n...output truncated" : str;
};

// Runs arbitrary code in a per-request temp directory using execFile (no shell),
// then always removes the directory. Keeps the plain-text response contract the
// Coder UI expects so no frontend changes are required.
const runStudentCode = async (res, runArgs, cwd) => {
  try {
    const { stdout, stderr } = await execFileAsync(runArgs[0], runArgs.slice(1), {
      cwd,
      timeout: EXEC_TIMEOUT_MS,
      maxBuffer: EXEC_MAX_BUFFER,
    });

    const output = truncateOutput(stdout);
    if (stderr) {
      res.send(truncateOutput(stderr));
      return;
    }
    res.send(output);
  } catch (error) {
    if (error.killed) {
      res.send("Error: execution timed out (5 second limit).");
      return;
    }
    const message =
      (error.stderr && truncateOutput(error.stderr)) ||
      (error.stdout && truncateOutput(error.stdout)) ||
      error.message ||
      "Execution failed.";
    res.send(`Error: ${message}`);
  }
};

// All three executors require an authenticated user (students taking an exam),
// which also blocks anonymous callers from using the server as a free sandbox.
app.post(
  "/run-python",
  protect,
  asyncHandler(async (req, res) => {
    const { code } = req.body || {};
    if (typeof code !== "string" || code.trim().length === 0) {
      res.status(400).send("Error: no code provided.");
      return;
    }
    if (code.length > MAX_CODE_LENGTH) {
      res.status(400).send(`Error: code exceeds the ${MAX_CODE_LENGTH} character limit.`);
      return;
    }
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "proctor-py-"));
    try {
      const filePath = path.join(dir, "script.py");
      fs.writeFileSync(filePath, code);
      await runStudentCode(res, ["python", filePath], dir);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  })
);

app.post(
  "/run-javascript",
  protect,
  asyncHandler(async (req, res) => {
    const { code } = req.body || {};
    if (typeof code !== "string" || code.trim().length === 0) {
      res.status(400).send("Error: no code provided.");
      return;
    }
    if (code.length > MAX_CODE_LENGTH) {
      res.status(400).send(`Error: code exceeds the ${MAX_CODE_LENGTH} character limit.`);
      return;
    }
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "proctor-js-"));
    try {
      const filePath = path.join(dir, "script.js");
      fs.writeFileSync(filePath, code);
      await runStudentCode(res, ["node", filePath], dir);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  })
);

app.post(
  "/run-java",
  protect,
  asyncHandler(async (req, res) => {
    const { code } = req.body || {};
    if (typeof code !== "string" || code.trim().length === 0) {
      res.status(400).send("Error: no code provided.");
      return;
    }
    if (code.length > MAX_CODE_LENGTH) {
      res.status(400).send(`Error: code exceeds the ${MAX_CODE_LENGTH} character limit.`);
      return;
    }
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "proctor-java-"));
    try {
      const filePath = path.join(dir, "Main.java");
      fs.writeFileSync(filePath, code);
      try {
        await execFileAsync("javac", [filePath], { cwd: dir, timeout: EXEC_TIMEOUT_MS });
      } catch (compileError) {
        res.send(`Error: ${truncateOutput(compileError.stderr || compileError.message)}`);
        return;
      }
      await runStudentCode(res, ["java", "Main"], dir);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  })
);

// Routes
app.use("/api/users", userRoutes);
app.use("/api/users", examRoutes);
app.use("/api/users", resultRoutes);
app.use("/api/coding", codingRoutes);

// we we are deploying this in production
// make frontend build then
if (process.env.NODE_ENV === "production") {
  const __dirname = path.resolve();
  // we making front build folder static to serve from this app
  app.use(express.static(path.join(__dirname, "/frontend/dist")));

  // if we get an routes that are not define by us we show then index html file
  // every enpoint that is not api/users go to this index file
  app.get("*", (req, res) =>
    res.sendFile(path.resolve(__dirname, "frontend", "dist", "index.html"))
  );
} else {
  app.get("/", (req, res) => {
    res.send("<h1>server is running </h1>");
  });
}

// Error handling middleware - must be after all routes
app.use(notFound);
app.use(errorHandler);

// Server
app.listen(port, () => {
  console.log(`server is running on http://localhost:${port}`);
});

// Todos:
// -**POST /api/users**- Register a users
// -**POST /api/users/auth**- Authenticate a user and get token
// -**POST /api/users/logout**- logou user and clear cookie
// -**GET /api/users/profile**- Get user Profile
// -**PUT /api/users/profile**- Update user Profile
