import mongoose, { Schema, Document, Model } from "mongoose";

export interface ILookupOtp extends Document {
  challengeId: string;
  submissionId: mongoose.Types.ObjectId;
  submissionReference: string;
  codeHash: string;
  maskedRecipients: string[];
  attempts: number;
  maxAttempts: number;
  expiresAt: Date;
  consumedAt?: Date;
  ipAddress?: string;
  createdAt: Date;
  updatedAt: Date;
}

const LookupOtpSchema = new Schema<ILookupOtp>(
  {
    challengeId: {
      type: String,
      required: true,
      unique: true,
      index: true,
      trim: true,
    },
    submissionId: {
      type: Schema.Types.ObjectId,
      ref: "Submission",
      required: true,
      index: true,
    },
    submissionReference: {
      type: String,
      required: true,
      trim: true,
    },
    codeHash: {
      type: String,
      required: true,
      trim: true,
    },
    maskedRecipients: {
      type: [String],
      default: [],
    },
    attempts: {
      type: Number,
      default: 0,
    },
    maxAttempts: {
      type: Number,
      default: 5,
    },
    expiresAt: {
      type: Date,
      required: true,
      index: { expires: 0 }, // MongoDB TTL cleanup automatically deletes expired OTP docs
    },
    consumedAt: {
      type: Date,
    },
    ipAddress: {
      type: String,
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

export const LookupOtp: Model<ILookupOtp> =
  mongoose.models.LookupOtp || mongoose.model<ILookupOtp>("LookupOtp", LookupOtpSchema);
