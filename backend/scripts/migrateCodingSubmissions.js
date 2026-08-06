import mongoose from "mongoose";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import CodingQuestion from "../models/codingQuestionModel.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, "../.env") });

// One-off migration:
//   submittedAnswer (single shared subdoc) -> submittedAnswers (per-user array)
//
// Historical submissions carried no userId, so they cannot be attributed to a
// student; they are preserved without a userId rather than deleted.
const migrate = async () => {
  await mongoose.connect(process.env.MONGO_URL);
  console.log("Connected to MongoDB");

  const collection = CodingQuestion.collection;
  const legacyDocs = await collection
    .find({ submittedAnswer: { $exists: true } })
    .toArray();

  let migrated = 0;
  for (const doc of legacyDocs) {
    const legacy = doc.submittedAnswer;
    const update = {
      $unset: { submittedAnswer: "" },
    };

    if (legacy && legacy.code) {
      update.$set = {
        submittedAnswers: [
          {
            code: legacy.code,
            language: legacy.language,
            status: legacy.status || "pending",
            executionTime: 0,
            // userId intentionally omitted: not recorded historically
          },
        ],
      };
    } else {
      update.$set = { submittedAnswers: [] };
    }

    await collection.updateOne({ _id: doc._id }, update);
    migrated++;
  }

  console.log(`Migrated ${migrated} coding question document(s)`);
  await mongoose.disconnect();
};

migrate()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("Migration failed:", err);
    process.exit(1);
  });
