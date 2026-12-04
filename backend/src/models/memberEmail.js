import mongoose from 'mongoose';

const { Schema } = mongoose;
const oid = Schema.Types.ObjectId;

/** A no-reply email an admin wrote to one member (Admin → Send email). Kept as history; deleting removes only the record. */
const memberEmailSchema = new Schema({
  member: { type: oid, ref: 'User', required: true, index: true },
  to: { type: String, required: true },
  subject: { type: String, required: true, maxlength: 150 },
  message: { type: String, required: true, maxlength: 5000 },
  supportLine: { type: Boolean, default: true }, // "Need help? Contact support@…" added to the email
  status: { type: String, enum: ['sent', 'failed'], default: 'sent' },
  error: String,
  sentBy: { type: oid, ref: 'User' },
}, { timestamps: true });

export const MemberEmail = mongoose.model('MemberEmail', memberEmailSchema);