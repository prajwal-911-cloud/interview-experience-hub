const mongoose = require('mongoose');

const BookingSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true, index: true },
  studentId: { type: String, required: true, index: true },
  studentName: { type: String, default: '' },
  interviewerId: { type: String, required: true, index: true },
  interviewerName: { type: String, default: '' },
  domain: { type: String, default: '' },
  preferredSlots: { type: Array, default: [] },
  selectedSlot: { type: Object, default: null },
  date: { type: String, default: '' },
  slot: { type: String, default: '' },
  status: {
    type: String,
    default: 'pending',
    enum: ['pending', 'accepted', 'confirmed', 'rejected', 'reschedule_requested', 'cancelled', 'cancelled_by_interviewer', 'cancelled_by_student', 'no_response', 'meeting_link_uploaded', 'completed', 'reassigned', 'expired', 'pending_payment', 'pending_verification']
  },
  paymentProof: { type: String, default: null },
  paymentProofName: { type: String, default: '' },
  paymentStatus: { type: String, enum: ['not_uploaded', 'pending_verification', 'verified', 'rejected'], default: 'not_uploaded' },
  paymentVerifiedAt: { type: String, default: null },
  paymentVerifiedBy: { type: String, default: null },
  utiNumber: { type: String, default: '' },
  meetingLink: { type: String, default: null },
  zoomLink: { type: String, default: '' },
  approvalDeadlineAt: { type: String, default: null },
  interviewerMessage: { type: String, default: '' },
  notifications: { type: Array, default: [] },
  feedback: { type: Object, default: null },
  studentFeedback: { type: Object, default: null },
  createdAt: { type: String, default: () => new Date().toISOString() },
  updatedAt: { type: String, default: () => new Date().toISOString() }
}, { versionKey: false });

module.exports = mongoose.models.Booking || mongoose.model('Booking', BookingSchema);
