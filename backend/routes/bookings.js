const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');

const Booking = require('../models/Booking');
const User = require('../models/User');
const cloudinary = require('../config/cloudinary');

const ALLOWED_IMAGE_MIME_TYPES = ['image/jpeg', 'image/png'];
const ALLOWED_PAYMENT_MIME_TYPES = ['application/pdf', ...ALLOWED_IMAGE_MIME_TYPES];
const ALLOWED_RESUME_MIME_TYPES = ['application/pdf', ...ALLOWED_IMAGE_MIME_TYPES];
const SIX_HOURS_MS = 6 * 60 * 60 * 1000;

const paymentUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_PAYMENT_MIME_TYPES.includes(file.mimetype)) {
      return cb(new Error('Only PDF/JPG/PNG payment proof files are allowed.'));
    }
    cb(null, true);
  }
});

const resumeStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, path.join(__dirname, '../uploads/')),
  filename: (req, file, cb) => cb(null, `${Date.now()}-${file.originalname.replace(/\s+/g, '-')}`)
});

const uploadResume = multer({
  storage: resumeStorage,
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_RESUME_MIME_TYPES.includes(file.mimetype)) {
      return cb(new Error('Only PDF/JPG/PNG resumes are allowed.'));
    }
    cb(null, true);
  }
});

const requireAuth = (req, res, next) => {
  if (!req.session || !req.session.user) {
    return res.status(401).json({ error: 'Not authenticated' });
  }
  next();
};

const normalizeSlots = (slotsInput, fallbackSlot, fallbackDate) => {
  if (slotsInput) {
    let parsed = slotsInput;
    if (typeof slotsInput === 'string') {
      parsed = JSON.parse(slotsInput);
    }

    if (!Array.isArray(parsed) || parsed.length === 0) {
      return [];
    }

    return parsed
      .filter(slot => slot && slot.date && slot.time)
      .map(slot => ({
        date: String(slot.date),
        time: String(slot.time),
        label: `${slot.date} ${slot.time}`
      }));
  }

  if (fallbackDate && fallbackSlot) {
    return [{ date: String(fallbackDate), time: String(fallbackSlot), label: `${fallbackDate} ${fallbackSlot}` }];
  }

  return [];
};

const uploadToCloudinary = (fileBuffer, mimeType, originalname) => new Promise((resolve, reject) => {
  const resourceType = mimeType === 'application/pdf' ? 'raw' : 'image';
  const upload = cloudinary.uploader.upload_stream({
    folder: 'interview-experience-hub/payment-proofs',
    resource_type: resourceType,
    public_id: `${Date.now()}-${originalname.replace(/\s+/g, '-')}`
  }, (err, result) => {
    if (err) return reject(err);
    resolve(result);
  });
  upload.end(fileBuffer);
});

const enforceExpiry = async () => {
  const now = Date.now();
  const actionable = ['pending', 'pending_payment', 'pending_verification'];
  const bookings = await Booking.find({ status: { $in: actionable } });

  for (const booking of bookings) {
    const deadline = booking.approvalDeadlineAt || new Date(new Date(booking.createdAt).getTime() + SIX_HOURS_MS).toISOString();
    if (now <= new Date(deadline).getTime()) {
      if (!booking.approvalDeadlineAt) {
        booking.approvalDeadlineAt = deadline;
        await booking.save();
      }
      continue;
    }

    booking.status = 'no_response';
    booking.approvalDeadlineAt = deadline;
    booking.updatedAt = new Date().toISOString();
    booking.interviewerMessage = booking.interviewerMessage || 'Request expired — no response within 6 hours. You can reassign to another interviewer.';
    booking.notifications = [
      ...(booking.notifications || []),
      {
        id: `notif-${Date.now()}-${booking.id}`,
        recipientRole: 'student',
        type: 'booking_expired',
        message: 'Your interview request was not approved within 6 hours. You can reassign to another interviewer from your dashboard.',
        createdAt: new Date().toISOString(),
        read: false
      }
    ];
    await booking.save();
  }
};

router.post('/', requireAuth, (req, res) => {
  paymentUpload.single('paymentProof')(req, res, async (uploadError) => {
    if (uploadError) {
      return res.status(400).json({ error: uploadError.message });
    }

    try {
      const { interviewerId, date, slot, domain, slots } = req.body;
      const preferredSlots = normalizeSlots(slots, slot, date);

      if (!interviewerId || preferredSlots.length === 0) {
        return res.status(400).json({ error: 'Interviewer and at least one preferred slot are required.' });
      }
      if (!req.file) {
        return res.status(400).json({ error: 'Please upload payment proof before sending interview request.' });
      }

      await enforceExpiry();
      const uploaded = await uploadToCloudinary(req.file.buffer, req.file.mimetype, req.file.originalname);
      const createdAt = new Date().toISOString();

      const newBooking = await Booking.create({
        id: Date.now().toString(),
        studentId: req.session.user.id,
        studentName: req.session.user.name,
        interviewerId,
        domain,
        preferredSlots,
        selectedSlot: null,
        date: preferredSlots[0].date,
        slot: preferredSlots[0].time,
        status: 'pending',
        paymentProof: uploaded.secure_url,
        paymentProofName: req.file.originalname,
        paymentStatus: 'pending_verification',
        paymentVerifiedAt: null,
        paymentVerifiedBy: null,
        meetingLink: null,
        approvalDeadlineAt: new Date(Date.now() + SIX_HOURS_MS).toISOString(),
        interviewerMessage: '',
        createdAt,
        updatedAt: createdAt,
        notifications: [
          {
            id: `notif-${Date.now()}-interviewer`,
            recipientRole: 'interviewer',
            type: 'booking_requested',
            message: `${req.session.user.name} requested an interview with ${preferredSlots.length} preferred slot(s).`,
            createdAt,
            read: false
          }
        ]
      });

      res.status(201).json({ message: 'Booking request created', booking: newBooking.toObject() });
    } catch {
      return res.status(400).json({ error: 'Invalid booking request format.' });
    }
  });
});

router.get('/my-bookings', requireAuth, async (req, res) => {
  await enforceExpiry();

  const userId = req.session.user.id;
  const role = req.session.user.role;

  let query = {};
  if (role === 'student') query = { studentId: userId };
  if (role === 'interviewer') query = { interviewerId: userId };

  let myBookings = await Booking.find(query).lean();
  const users = await User.find({}).lean();
  const usersById = new Map(users.map(user => [user.id, user]));

  myBookings = myBookings.map(booking => {
    const student = usersById.get(booking.studentId);
    const interviewer = usersById.get(booking.interviewerId);
    return {
      ...booking,
      studentName: booking.studentName || student?.name || 'Student',
      interviewerName: booking.interviewerName || interviewer?.name || 'Interviewer'
    };
  });

  res.json({ bookings: myBookings });
});

router.put('/:id/payment-verification', requireAuth, async (req, res) => {
  if (!['interviewer', 'admin'].includes(req.session.user.role)) {
    return res.status(403).json({ error: 'Unauthorized' });
  }

  const { paymentStatus } = req.body;
  if (!['verified', 'rejected'].includes(paymentStatus)) {
    return res.status(400).json({ error: 'paymentStatus must be either verified or rejected.' });
  }

  await enforceExpiry();
  const booking = await Booking.findOne({ id: req.params.id });
  if (!booking) return res.status(404).json({ error: 'Booking not found' });

  if (req.session.user.role === 'interviewer' && booking.interviewerId !== req.session.user.id) {
    return res.status(403).json({ error: 'Unauthorized for this booking.' });
  }

  booking.paymentStatus = paymentStatus;
  booking.paymentVerifiedBy = req.session.user.id;
  booking.paymentVerifiedAt = paymentStatus === 'verified' ? new Date().toISOString() : null;
  booking.updatedAt = new Date().toISOString();
  booking.notifications = [
    ...(booking.notifications || []),
    {
      id: `notif-${Date.now()}-${booking.id}`,
      recipientId: booking.studentId,
      recipientRole: 'student',
      type: paymentStatus === 'verified' ? 'payment_verified' : 'payment_rejected',
      title: paymentStatus === 'verified' ? 'Payment Verified' : 'Payment Not Confirmed',
      message: paymentStatus === 'verified'
        ? 'Payment verified. Your interview request is ready for acceptance.'
        : 'Payment proof was not confirmed. Please contact interviewer or upload correct proof if supported.',
      bookingId: booking.id,
      createdAt: new Date().toISOString(),
      read: false
    }
  ];

  await booking.save();
  res.json({ message: 'Payment verification updated', booking: booking.toObject() });
});

router.put('/:id/status', requireAuth, async (req, res) => {
  const { status, message, selectedSlot } = req.body;

  if (req.session.user.role === 'interviewer' && req.session.user.id !== undefined) {
    const interviewerAllowed = ['accepted', 'confirmed', 'rejected', 'reschedule_requested', 'cancelled', 'completed'];
    if (!interviewerAllowed.includes(status)) {
      return res.status(400).json({ error: 'Invalid status for interviewer action.' });
    }
  }

  if (req.session.user.role === 'student' && req.session.user.id !== undefined) {
    const studentAllowed = ['cancelled'];
    if (!studentAllowed.includes(status)) {
      return res.status(403).json({ error: 'Students can only cancel bookings.' });
    }
  }

  await enforceExpiry();
  const booking = await Booking.findOne({ id: req.params.id });
  if (!booking) return res.status(404).json({ error: 'Booking not found' });

  if (req.session.user.role === 'interviewer' && booking.interviewerId !== req.session.user.id) {
    return res.status(403).json({ error: 'Unauthorized for this booking.' });
  }
  if (req.session.user.role === 'student' && booking.studentId !== req.session.user.id) {
    return res.status(403).json({ error: 'Unauthorized for this booking.' });
  }

  const noResponseOrCancelled = ['no_response', 'cancelled', 'rejected'];
  if (noResponseOrCancelled.includes(booking.status)) {
    return res.status(409).json({ error: 'This request can no longer be updated.' });
  }

  booking.status = status;
  booking.updatedAt = new Date().toISOString();

  if (status === 'accepted') {
    if (booking.paymentStatus !== 'verified') {
      return res.status(409).json({ error: 'Payment must be verified before accepting this booking.' });
    }
    if (!selectedSlot?.date || !selectedSlot?.time) {
      return res.status(400).json({ error: 'A slot must be selected from the student\'s preferred slots.' });
    }
    booking.selectedSlot = {
      date: selectedSlot.date,
      time: selectedSlot.time,
      label: `${selectedSlot.date} ${selectedSlot.time}`
    };
    booking.date = selectedSlot.date;
    booking.slot = selectedSlot.time;
    booking.status = 'confirmed';
    booking.notifications = [
      ...(booking.notifications || []),
      {
        id: `notif-${Date.now()}-${booking.id}`,
        recipientId: booking.studentId,
        recipientRole: 'student',
        type: 'booking_accepted',
        title: 'Booking Accepted',
        message: 'Your interview booking has been accepted.',
        bookingId: booking.id,
        createdAt: new Date().toISOString(),
        read: false
      }
    ];
  }

  if (status === 'cancelled') {
    const cancelledBy = req.session.user.role === 'interviewer' ? 'interviewer' : 'student';
    booking.status = cancelledBy === 'interviewer' ? 'cancelled_by_interviewer' : 'cancelled_by_student';
    booking.interviewerMessage = message || `Cancelled by ${cancelledBy}.`;
    booking.notifications = [
      ...(booking.notifications || []),
      {
        id: `notif-${Date.now()}-${booking.id}`,
        recipientRole: cancelledBy === 'interviewer' ? 'student' : 'interviewer',
        type: `booking_${booking.status}`,
        message: cancelledBy === 'interviewer'
          ? `Interviewer cancelled the booking.${booking.paymentStatus === 'verified' || !booking.paymentProof ? ' Payment remains valid.' : ' Amount will not be refunded.'}`
          : 'Student cancelled the interview. Amount will not be refunded.',
        createdAt: new Date().toISOString(),
        read: false
      }
    ];
  }

  if (status === 'completed' && req.session.user.role === 'interviewer') {
    booking.notifications = [
      ...(booking.notifications || []),
      {
        id: `notif-${Date.now()}-${booking.id}`,
        recipientId: booking.studentId,
        recipientRole: 'student',
        type: 'interview_completed',
        title: 'Interview Completed',
        message: 'Your interviewer marked the interview as successful. Please share your feedback.',
        bookingId: booking.id,
        createdAt: new Date().toISOString(),
        read: false
      }
    ];
  }

  if (message && status !== 'cancelled') booking.interviewerMessage = message;

  await booking.save();
  res.json({ message: 'Booking updated', booking: booking.toObject() });
});

router.put('/:id/meeting-link', requireAuth, async (req, res) => {
  if (!['interviewer', 'admin'].includes(req.session.user.role)) {
    return res.status(403).json({ error: 'Unauthorized' });
  }

  const { meetingLink } = req.body;
  if (!meetingLink || typeof meetingLink !== 'string' || meetingLink.trim().length === 0) {
    return res.status(400).json({ error: 'Meeting link is required.' });
  }

  const trimmed = meetingLink.trim();
  const isHttpLink = /^https?:\/\//i.test(trimmed);
  const isMeet = trimmed.includes('meet.google.com');

  if (!isHttpLink || !isMeet) {
    return res.status(400).json({ error: 'Only valid Google Meet links are allowed.' });
  }

  await enforceExpiry();
  const booking = await Booking.findOne({ id: req.params.id });
  if (!booking) return res.status(404).json({ error: 'Booking not found' });

  if (req.session.user.role === 'interviewer' && booking.interviewerId !== req.session.user.id) {
    return res.status(403).json({ error: 'Unauthorized for this booking.' });
  }

  const confirmedStatuses = ['confirmed', 'accepted', 'meeting_link_uploaded'];
  if (!confirmedStatuses.includes(booking.status)) {
    return res.status(409).json({ error: 'Meeting link can only be uploaded for confirmed bookings.' });
  }

  booking.meetingLink = trimmed;
  booking.status = 'meeting_link_uploaded';
  booking.updatedAt = new Date().toISOString();
  booking.notifications = [
    ...(booking.notifications || []),
    {
      id: `notif-${Date.now()}-${booking.id}`,
      recipientId: booking.studentId,
      recipientRole: 'student',
      type: 'meeting_link_uploaded',
      title: 'Google Meet Link Uploaded',
      message: 'Your interviewer has uploaded the Google Meet link for your interview.',
      meetingLink: trimmed,
      bookingId: booking.id,
      createdAt: new Date().toISOString(),
      read: false
    }
  ];

  await booking.save();
  res.json({ message: 'Google Meet link uploaded successfully', booking: booking.toObject() });
});

router.post('/:id/reassign', requireAuth, async (req, res) => {
  if (req.session.user.role !== 'student') {
    return res.status(403).json({ error: 'Only students can reassign.' });
  }

  const { newInterviewerId, newSlots } = req.body;
  if (!newInterviewerId) {
    return res.status(400).json({ error: 'New interviewer is required.' });
  }

  await enforceExpiry();
  const booking = await Booking.findOne({ id: req.params.id });
  if (!booking) return res.status(404).json({ error: 'Booking not found' });

  if (booking.studentId !== req.session.user.id) {
    return res.status(403).json({ error: 'Unauthorized.' });
  }

  const reassignableStatuses = ['cancelled_by_interviewer', 'no_response', 'rejected'];
  if (!reassignableStatuses.includes(booking.status)) {
    return res.status(409).json({ error: 'Reassignment is only available when the interviewer cancelled or did not respond within 6 hours.' });
  }

  const newInterviewer = await User.findOne({ id: newInterviewerId, role: 'interviewer' }).lean();
  if (!newInterviewer) {
    return res.status(404).json({ error: 'Interviewer not found.' });
  }

  const normalizedSlots = normalizeSlots(newSlots, null, null);
  if (normalizedSlots.length === 0) {
    return res.status(400).json({ error: 'At least one preferred slot is required.' });
  }

  booking.status = 'reassigned';
  booking.interviewerId = newInterviewerId;
  booking.interviewerName = newInterviewer.name;
  booking.preferredSlots = normalizedSlots;
  booking.selectedSlot = null;
  booking.meetingLink = null;
  booking.interviewerMessage = '';
  booking.approvalDeadlineAt = new Date(Date.now() + SIX_HOURS_MS).toISOString();
  booking.updatedAt = new Date().toISOString();
  booking.notifications = [
    ...(booking.notifications || []),
    {
      id: `notif-${Date.now()}-${booking.id}`,
      recipientRole: 'interviewer',
      type: 'booking_reassigned',
      message: `${booking.studentName} reassigned you to an interview. ${normalizedSlots.length} preferred slot(s) selected.`,
      createdAt: new Date().toISOString(),
      read: false
    }
  ];

  await booking.save();
  res.json({ message: 'Booking reassigned', booking: booking.toObject() });
});

router.post('/:id/feedback', requireAuth, async (req, res) => {
  if (req.session.user.role !== 'interviewer') {
    return res.status(403).json({ error: 'Unauthorized' });
  }

  const { communication, technical, behaviour, confidence, resumeScore, comments } = req.body;
  await enforceExpiry();
  const booking = await Booking.findOne({ id: req.params.id });

  if (!booking) return res.status(404).json({ error: 'Booking not found' });

  booking.feedback = {
    communication: Number(communication),
    technical: Number(technical),
    behaviour: Number(behaviour),
    confidence: Number(confidence),
    resumeScore: Number(resumeScore),
    comments,
    submittedAt: new Date().toISOString()
  };
  booking.status = 'completed';
  booking.updatedAt = new Date().toISOString();

  await booking.save();
  res.json({ message: 'Feedback submitted', booking: booking.toObject() });
});

router.post('/:id/student-feedback', requireAuth, async (req, res) => {
  if (req.session.user.role !== 'student') {
    return res.status(403).json({ error: 'Only students can submit this feedback.' });
  }

  const { rating, comments } = req.body;
  const numericRating = Number(rating);
  if (!numericRating || numericRating < 1 || numericRating > 5) {
    return res.status(400).json({ error: 'Rating must be between 1 and 5.' });
  }

  await enforceExpiry();
  const booking = await Booking.findOne({ id: req.params.id });
  if (!booking) return res.status(404).json({ error: 'Booking not found' });

  if (booking.studentId !== req.session.user.id) {
    return res.status(403).json({ error: 'Unauthorized for this booking.' });
  }

  booking.studentFeedback = {
    rating: numericRating,
    comments: comments || '',
    submittedAt: new Date().toISOString()
  };
  booking.updatedAt = new Date().toISOString();
  booking.notifications = [
    ...(booking.notifications || []),
    {
      id: `notif-${Date.now()}-${booking.id}`,
      recipientId: booking.interviewerId,
      recipientRole: 'interviewer',
      type: 'student_feedback_submitted',
      title: 'Student Feedback Received',
      message: `${booking.studentName || 'Student'} submitted interview feedback.`,
      bookingId: booking.id,
      createdAt: new Date().toISOString(),
      read: false
    }
  ];

  await booking.save();
  res.json({ message: 'Student feedback submitted', booking: booking.toObject() });
});

router.post('/resumes', requireAuth, (req, res) => {
  if (req.session.user.role !== 'student') {
    return res.status(403).json({ error: 'Only students can upload resumes.' });
  }

  uploadResume.single('resume')(req, res, async (uploadError) => {
    if (uploadError) {
      return res.status(400).json({ error: uploadError.message });
    }

    if (!req.file) {
      return res.status(400).json({ error: 'Resume file is required.' });
    }

    const user = await User.findOne({ id: req.session.user.id });
    if (!user) return res.status(404).json({ error: 'Student not found.' });

    const resumeRecord = {
      id: `resume-${Date.now()}`,
      fileName: req.file.originalname,
      filePath: `/uploads/${req.file.filename}`,
      mimeType: req.file.mimetype,
      size: req.file.size,
      uploadedAt: new Date().toISOString(),
      ratings: []
    };

    user.resumes = user.resumes || [];
    user.resumes.push(resumeRecord);
    await user.save();

    res.status(201).json({ message: 'Resume uploaded', resume: resumeRecord });
  });
});

router.get('/resumes/me', requireAuth, async (req, res) => {
  if (req.session.user.role !== 'student') {
    return res.status(403).json({ error: 'Only students can view own resumes here.' });
  }

  const student = await User.findOne({ id: req.session.user.id }).lean();
  res.json({ resumes: student?.resumes || [] });
});

router.get('/students/:studentId/resumes', requireAuth, async (req, res) => {
  if (!['interviewer', 'admin'].includes(req.session.user.role)) {
    return res.status(403).json({ error: 'Unauthorized' });
  }

  const student = await User.findOne({ id: req.params.studentId, role: 'student' }).lean();
  if (!student) return res.status(404).json({ error: 'Student not found' });

  res.json({
    student: { id: student.id, name: student.name, email: student.email },
    resumes: student.resumes || []
  });
});

router.post('/students/:studentId/resumes/:resumeId/rate', requireAuth, async (req, res) => {
  if (req.session.user.role !== 'interviewer') {
    return res.status(403).json({ error: 'Only interviewers can rate resumes.' });
  }

  const { rating, feedback } = req.body;
  const numericRating = Number(rating);
  if (!numericRating || numericRating < 1 || numericRating > 5) {
    return res.status(400).json({ error: 'Rating must be between 1 and 5.' });
  }

  const student = await User.findOne({ id: req.params.studentId, role: 'student' });
  if (!student) return res.status(404).json({ error: 'Student not found.' });

  const resumes = student.resumes || [];
  const resumeIndex = resumes.findIndex(r => r.id === req.params.resumeId);
  if (resumeIndex === -1) return res.status(404).json({ error: 'Resume not found.' });

  const ratingRecord = {
    id: `rating-${Date.now()}`,
    rating: numericRating,
    feedback: feedback || '',
    ratedById: req.session.user.id,
    ratedByName: req.session.user.name,
    ratedAt: new Date().toISOString()
  };

  resumes[resumeIndex].ratings = resumes[resumeIndex].ratings || [];
  resumes[resumeIndex].ratings.push(ratingRecord);
  student.resumes = resumes;
  await student.save();

  res.json({ message: 'Resume rating saved', rating: ratingRecord, resume: resumes[resumeIndex] });
});

module.exports = router;
