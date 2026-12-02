import mongoose from 'mongoose';

const { Schema } = mongoose;
const oid = Schema.Types.ObjectId;

export const ANNOUNCEMENT_TYPES = ['info', 'maintenance', 'security', 'feature', 'critical', 'account', 'campaign'];

/** Dashboard banner for all members or one member. Critical banners can't be dismissed. */
const announcementSchema = new Schema({
  type: { type: String, enum: ANNOUNCEMENT_TYPES, default: 'info' },
  title: { type: String, required: true, maxlength: 120 },
  message: { type: String, required: true, maxlength: 1000 },
  audience: { type: String, enum: ['all', 'member'], default: 'all', index: true },
  user: { type: oid, ref: 'User', index: true }, // when audience = member
  campaign: { type: oid, ref: 'Campaign', index: true }, // "New push" banner: only shown while the campaign is open
  startsAt: { type: Date, default: Date.now, index: true },
  endsAt: { type: Date, default: null },
  endedAt: { type: Date, default: null }, // ended early by an admin
  ctaLabel: String,
  ctaUrl: String,
  sendNotification: { type: Boolean, default: false },
  sendEmail: { type: Boolean, default: false },
  deliveredAt: { type: Date, default: null }, // set once it went live (notifications/emails sent)
  dismissedBy: { type: [oid], default: [], select: false },
  createdBy: { type: oid, ref: 'User' },
}, { timestamps: true });

export const Announcement = mongoose.model('Announcement', announcementSchema);