import mongoose from "mongoose";

// Define a schema for the cheating log
const cheatingLogSchema = new mongoose.Schema(
  {
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    noFaceCount: { type: Number, default: 0 },
    multipleFaceCount: { type: Number, default: 0 },
    cellPhoneCount: { type: Number, default: 0 },
    prohibitedObjectCount: { type: Number, default: 0 },
    // Live face does not match the enrolled face (possible impersonation).
    faceMismatchCount: { type: Number, default: 0 },

    // Exam attempt identifier (generated when the student starts the test)
    testId: { type: String },

    // Tab / window switch detection
    tabSwitchCount: { type: Number, default: 0 },
    tabSwitchLimit: { type: Number, default: 3 },
    autoSubmitted: { type: Boolean, default: false },
    tabSwitchEvents: [
      {
        eventType: {
          type: String,
          enum: ["tab_hidden", "window_blur", "window_focus"],
          required: true,
        },
        timestamp: { type: Date, required: true },
        studentId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
      },
    ],

    examId: { type: String, required: true },
    email: { type: String, required: true },
    username: { type: String, required: true },

    screenshots: [
      {
        url: { type: String, required: true },
        type: {
          type: String,
          enum: ["noFace", "multipleFace", "cellPhone", "prohibitedObject", "faceMismatch"],
          required: true,
        },
        detectedAt: { type: Date, default: Date.now },
      },
    ],
  },
  {
    timestamps: true,
  }
);

// Create a model using the schema
const CheatingLog = mongoose.model("CheatingLog", cheatingLogSchema);

export default CheatingLog;
