import asyncHandler from "express-async-handler";
import CheatingLog from "../models/cheatingLogModel.js";

// @desc Save cheating log data
// @route POST /api/users/cheatingLogs
// @access Private
const saveCheatingLog = asyncHandler(async (req, res) => {
  const {
    noFaceCount,
    multipleFaceCount,
    cellPhoneCount,
    prohibitedObjectCount,
    faceMismatchCount,
    tabSwitchCount,
    tabSwitchLimit,
    tabSwitchEvents,
    autoSubmitted,
    testId,
    examId,
    username,
    email,
    screenshots,
  } = req.body;

  console.log("Received cheating log data:", {
    noFaceCount,
    multipleFaceCount,
    cellPhoneCount,
    prohibitedObjectCount,
    faceMismatchCount,
    tabSwitchCount,
    tabSwitchLimit,
    tabSwitchEvents,
    testId,
    examId,
    username,
    email,
    screenshots,
  });

  // Find the existing attempt log (created by tab-switch events) so we can
  // merge its accumulated data instead of wiping it.
  const existingLog = await CheatingLog.findOne({
    examId,
    email,
    testId: testId || null,
  });

  const update = {
    studentId: req.user._id,
    noFaceCount: parseInt(noFaceCount) || 0,
    multipleFaceCount: parseInt(multipleFaceCount) || 0,
    cellPhoneCount: parseInt(cellPhoneCount) || 0,
    prohibitedObjectCount: parseInt(prohibitedObjectCount) || 0,
    faceMismatchCount: parseInt(faceMismatchCount) || 0,
    examId,
    username,
    email,
    screenshots: screenshots || [],
  };

  if (testId) update.testId = testId;

  // Merge tab-switch data if the client provided it.
  if (typeof tabSwitchCount === "number" && !Number.isNaN(tabSwitchCount)) {
    update.tabSwitchCount = Math.max(
      existingLog?.tabSwitchCount || 0,
      tabSwitchCount
    );
  }
  if (typeof tabSwitchLimit === "number" && !Number.isNaN(tabSwitchLimit)) {
    update.tabSwitchLimit = tabSwitchLimit;
  }
  if (autoSubmitted !== undefined) {
    update.autoSubmitted = autoSubmitted;
  }
  if (Array.isArray(tabSwitchEvents)) {
    const serverEvents = existingLog?.tabSwitchEvents || [];
    const merged = [...serverEvents];
    for (const event of tabSwitchEvents) {
      const alreadyThere = merged.some(
        (m) =>
          m.eventType === event.eventType &&
          m.timestamp &&
          event.timestamp &&
          new Date(m.timestamp).getTime() === new Date(event.timestamp).getTime()
      );
      if (!alreadyThere) {
        merged.push({
          eventType: event.eventType,
          timestamp: event.timestamp,
          studentId: req.user._id,
        });
      }
    }
    update.tabSwitchEvents = merged;
  }

  const savedLog = await CheatingLog.findOneAndUpdate(
    { examId, email, testId: testId || null },
    { $set: update },
    { new: true, upsert: true, runValidators: true }
  );
  console.log("Saved cheating log:", savedLog);

  res.status(200).json(savedLog);
});

// @desc Record a single tab/window switch event (incremental)
// @route POST /api/users/cheatingLogs/tab-switch
// @access Private
const saveTabSwitchEvent = asyncHandler(async (req, res) => {
  const { examId, testId, eventType, timestamp } = req.body;

  if (!examId || !testId) {
    res.status(400);
    throw new Error("examId and testId are required");
  }
  if (!["tab_hidden", "window_blur", "window_focus"].includes(eventType)) {
    res.status(400);
    throw new Error("Invalid eventType");
  }

  const studentId = req.user._id;
  const eventTime = timestamp ? new Date(timestamp) : new Date();

  const filter = { examId, email: req.user.email, testId };
  const isLeaving = eventType !== "window_focus";

  const existingLog = await CheatingLog.findOne(filter);

  if (existingLog) {
    existingLog.tabSwitchEvents.push({ eventType, timestamp: eventTime });
    if (isLeaving) existingLog.tabSwitchCount += 1;
    await existingLog.save();

    // Flag when the configurable limit is crossed so the client can auto-submit
    const shouldAutoSubmit =
      isLeaving && existingLog.tabSwitchCount >= existingLog.tabSwitchLimit;

    res.status(200).json({
      ...existingLog.toObject(),
      shouldAutoSubmit,
    });
  } else {
    const newLog = new CheatingLog({
      studentId,
      examId,
      testId,
      email: req.user.email,
      username: req.user.name,
      tabSwitchEvents: [{ eventType, timestamp: eventTime }],
      tabSwitchCount: isLeaving ? 1 : 0,
      autoSubmitted: false,
    });
    await newLog.save();
    res.status(201).json({ ...newLog.toObject(), shouldAutoSubmit: false });
  }
});

// @desc Get all cheating log data for a specific exam
// @route GET /api/users/cheatingLogs/:examId
// @access Private
const getCheatingLogsByExamId = asyncHandler(async (req, res) => {
  const examId = req.params.examId;
  const cheatingLogs = await CheatingLog.find({ examId });

  res.status(200).json(cheatingLogs);
});

export { saveCheatingLog, saveTabSwitchEvent, getCheatingLogsByExamId };
