const express = require('express');
const router = express.Router();
const bcrypt = require('bcrypt');

const User = require('../models/User');
const Booking = require('../models/Booking');

const requireAdmin = (req, res, next) => {
  if (!req.session?.user) return res.status(401).json({ error: 'Not authenticated' });
  if (req.session.user.role !== 'admin') return res.status(403).json({ error: 'Admin access required' });
  next();
};

const enforceExpiry = async () => {
  const now = Date.now();
  const actionable = ['pending', 'pending_payment', 'pending_verification'];
  const bookings = await Booking.find({ status: { $in: actionable } });
  for (const b of bookings) {
    const deadline = b.approvalDeadlineAt || new Date(new Date(b.createdAt).getTime() + 6 * 60 * 60 * 1000).toISOString();
    if (now <= new Date(deadline).getTime()) {
      if (!b.approvalDeadlineAt) {
        b.approvalDeadlineAt = deadline;
        await b.save();
      }
      continue;
    }
    b.status = 'expired';
    b.updatedAt = new Date().toISOString();
    await b.save();
  }
};

router.get('/stats', requireAdmin, async (req, res) => {
  await enforceExpiry();

  const [users, bookings] = await Promise.all([
    User.find({}).lean(),
    Booking.find({}).lean()
  ]);

  const students = users.filter(u => u.role === 'student');
  const interviewers = users.filter(u => u.role === 'interviewer');
  const totalBookings = bookings.length;
  const pending = bookings.filter(b => ['pending', 'pending_payment', 'pending_verification'].includes(b.status)).length;
  const completed = bookings.filter(b => b.status === 'completed').length;

  res.json({ totalStudents: students.length, totalInterviewers: interviewers.length, totalBookings, pendingRequests: pending, completedInterviews: completed });
});

router.get('/bookings', requireAdmin, async (req, res) => {
  await enforceExpiry();

  const [bookings, users] = await Promise.all([
    Booking.find({}).lean(),
    User.find({}).lean()
  ]);

  const usersById = new Map(users.map(u => [u.id, u]));
  const enriched = bookings.map(b => {
    const interviewer = usersById.get(b.interviewerId);
    return { ...b, interviewerName: interviewer?.name || 'Unknown', interviewerEmail: interviewer?.email || '' };
  });
  res.json({ bookings: enriched });
});

router.put('/bookings/:id', requireAdmin, async (req, res) => {
  const { status, newDate, newSlot, newInterviewerId, paymentStatus, zoomLink, message } = req.body;
  const booking = await Booking.findOne({ id: req.params.id });
  if (!booking) return res.status(404).json({ error: 'Booking not found' });

  const users = await User.find({}).lean();

  if (status) {
    const allowedStatuses = ['accepted', 'confirmed', 'rejected', 'reschedule_requested', 'cancelled', 'completed'];
    if (!allowedStatuses.includes(status)) return res.status(400).json({ error: 'Invalid status' });
    booking.status = status;
  }
  if (newDate || newSlot) {
    booking.date = newDate || booking.date;
    booking.slot = newSlot || booking.slot;
    if (newDate && newSlot) {
      booking.selectedSlot = { date: newDate, time: newSlot, label: `${newDate} ${newSlot}` };
    }
  }
  if (newInterviewerId) {
    const oldInterviewerId = booking.interviewerId;
    booking.interviewerId = newInterviewerId;
    const newInterviewer = users.find(u => u.id === newInterviewerId);
    if (newInterviewer) {
      booking.notifications = [
        ...(booking.notifications || []),
        {
          id: `notif-${Date.now()}-reassign`,
          recipientRole: 'interviewer',
          type: 'reassigned',
          message: `Booking reassigned to you by admin. Interview: ${booking.domain || 'General'}`,
          createdAt: new Date().toISOString(),
          read: false
        }
      ];
      if (oldInterviewerId) {
        booking.notifications.push({
          id: `notif-${Date.now()}-removed`,
          recipientRole: 'interviewer',
          type: 'reassigned_away',
          message: 'Booking removed from you by admin.',
          createdAt: new Date().toISOString(),
          read: false
        });
      }
    }
  }
  if (paymentStatus) booking.paymentStatus = paymentStatus;
  if (zoomLink) booking.zoomLink = zoomLink;
  if (message) booking.interviewerMessage = message;
  booking.updatedAt = new Date().toISOString();

  await booking.save();
  res.json({ message: 'Booking updated', booking: booking.toObject() });
});

router.put('/bookings/:id/payment', requireAdmin, async (req, res) => {
  const { paymentStatus, utiNumber } = req.body;
  const booking = await Booking.findOne({ id: req.params.id });
  if (!booking) return res.status(404).json({ error: 'Booking not found' });

  if (paymentStatus) booking.paymentStatus = paymentStatus;
  if (utiNumber) booking.utiNumber = utiNumber;
  booking.updatedAt = new Date().toISOString();

  await booking.save();
  res.json({ message: 'Payment status updated', booking: booking.toObject() });
});

router.get('/interviewers', requireAdmin, async (req, res) => {
  const [users, bookings] = await Promise.all([
    User.find({ role: 'interviewer' }).lean(),
    Booking.find({}).lean()
  ]);

  const interviewers = users.map(u => {
    const userBookings = bookings.filter(b => b.interviewerId === u.id);
    return {
      id: u.id, name: u.name, email: u.email, phone: u.phone || '',
      company: u.company || '', yearsOfExperience: u.yearsOfExperience || 0,
      specialization: u.specialization || '',
      status: u.status || 'active',
      proofOfWork: u.proofOfWork || null,
      createdAt: u.createdAt || null,
      totalBookings: userBookings.length,
      completedBookings: userBookings.filter(b => b.status === 'completed').length,
      pendingBookings: userBookings.filter(b => ['pending', 'pending_payment'].includes(b.status)).length
    };
  });
  res.json({ interviewers });
});

router.post('/interviewers', requireAdmin, async (req, res) => {
  const { name, email, phone, password, company, yearsOfExperience, specialization } = req.body;
  if (!name || !email || !password) return res.status(400).json({ error: 'Name, email, and password are required' });

  const existing = await User.findOne({ email }).lean();
  if (existing) return res.status(400).json({ error: 'Email already exists' });

  try {
    const hashedPassword = await bcrypt.hash(password, 10);
    const newInterviewer = await User.create({
      id: `interviewer-${Date.now()}`,
      role: 'interviewer',
      name,
      email,
      phone: phone || '',
      password: hashedPassword,
      company: company || '',
      yearsOfExperience: Number(yearsOfExperience) || 0,
      specialization: specialization || '',
      status: 'active',
      proofOfWork: null,
      createdAt: new Date().toISOString()
    });
    const safeUser = newInterviewer.toObject();
    delete safeUser.password;
    res.status(201).json({ message: 'Interviewer created', interviewer: safeUser });
  } catch {
    res.status(500).json({ error: 'Failed to create interviewer' });
  }
});

router.put('/interviewers/:id', requireAdmin, async (req, res) => {
  const { name, email, phone, company, yearsOfExperience, specialization, status } = req.body;
  const user = await User.findOne({ id: req.params.id, role: 'interviewer' });
  if (!user) return res.status(404).json({ error: 'Interviewer not found' });

  if (name) user.name = name;
  if (email) user.email = email;
  if (phone !== undefined) user.phone = phone;
  if (company !== undefined) user.company = company;
  if (yearsOfExperience !== undefined) user.yearsOfExperience = Number(yearsOfExperience);
  if (specialization !== undefined) user.specialization = specialization;
  if (status) user.status = status;

  await user.save();
  const safeUser = user.toObject();
  delete safeUser.password;
  res.json({ message: 'Interviewer updated', interviewer: safeUser });
});

router.delete('/interviewers/:id', requireAdmin, async (req, res) => {
  const user = await User.findOneAndDelete({ id: req.params.id, role: 'interviewer' });
  if (!user) return res.status(404).json({ error: 'Interviewer not found' });

  res.json({ message: 'Interviewer removed' });
});

router.get('/students', requireAdmin, async (req, res) => {
  const [users, bookings] = await Promise.all([
    User.find({ role: 'student' }).lean(),
    Booking.find({}).lean()
  ]);

  const students = users.map(u => {
    const userBookings = bookings.filter(b => b.studentId === u.id);
    return {
      id: u.id, name: u.name, email: u.email, phone: u.phone || '',
      college: u.college || '', course: u.course || '',
      resumesCount: (u.resumes || []).length,
      totalBookings: userBookings.length,
      completedBookings: userBookings.filter(b => b.status === 'completed').length,
      aiPracticeSessions: u.aiPracticeSessions || 0,
      aiPracticeTopics: u.aiPracticeTopics || [],
      lastActive: u.lastActive || u.createdAt || null,
      createdAt: u.createdAt || null
    };
  });
  res.json({ students });
});

router.delete('/students/:id', requireAdmin, async (req, res) => {
  const user = await User.findOneAndDelete({ id: req.params.id, role: 'student' });
  if (!user) return res.status(404).json({ error: 'Student not found' });

  res.json({ message: 'Student removed' });
});

router.get('/feedback', requireAdmin, async (req, res) => {
  const [bookings, users] = await Promise.all([
    Booking.find({}).lean(),
    User.find({}).lean()
  ]);

  const usersById = new Map(users.map(u => [u.id, u]));
  const feedbackData = bookings.map(b => {
    const interviewer = usersById.get(b.interviewerId);
    const student = usersById.get(b.studentId);
    const hasFeedback = !!(b.feedback && b.feedback.submittedAt);
    const isCompleted = b.status === 'completed';

    return {
      id: b.id,
      domain: b.domain || 'General',
      date: b.date,
      slot: b.slot,
      status: b.status,
      studentName: b.studentName || student?.name || 'Unknown',
      studentId: b.studentId,
      interviewerName: interviewer?.name || 'Unknown',
      interviewerId: b.interviewerId,
      feedback: b.feedback || null,
      feedbackStatus: isCompleted && hasFeedback ? 'submitted' : isCompleted ? 'skipped' : 'pending',
      createdAt: b.createdAt,
      completedAt: isCompleted ? b.updatedAt : null
    };
  });

  res.json({ feedback: feedbackData });
});

router.get('/analytics', requireAdmin, async (req, res) => {
  const [bookings, users] = await Promise.all([
    Booking.find({}).lean(),
    User.find({}).lean()
  ]);

  const now = new Date();
  const weekStart = new Date(now);
  weekStart.setDate(now.getDate() - now.getDay());
  weekStart.setHours(0, 0, 0, 0);

  const interviewsThisWeek = bookings.filter(b => {
    if (!b.selectedSlot?.date) return false;
    const bDate = new Date(b.selectedSlot.date);
    return bDate >= weekStart && b.status === 'completed';
  }).length;

  const completedWithFeedback = bookings.filter(b => b.feedback && b.feedback.confidence);
  const avgConfidence = completedWithFeedback.length > 0
    ? (completedWithFeedback.reduce((sum, b) => sum + b.feedback.confidence, 0) / completedWithFeedback.length).toFixed(1)
    : '0';

  const interviewerCounts = {};
  completedWithFeedback.forEach(b => {
    if (!interviewerCounts[b.interviewerId]) interviewerCounts[b.interviewerId] = { count: 0, totalRating: 0, ratings: 0 };
    interviewerCounts[b.interviewerId].count++;
    if (b.feedback.confidence) {
      interviewerCounts[b.interviewerId].totalRating += b.feedback.confidence;
      interviewerCounts[b.interviewerId].ratings++;
    }
  });

  const interviewerMetrics = Object.entries(interviewerCounts).map(([id, data]) => {
    const user = users.find(u => u.id === id);
    return {
      interviewerId: id,
      name: user?.name || 'Unknown',
      completedInterviews: data.count,
      avgConfidence: data.ratings > 0 ? (data.totalRating / data.ratings).toFixed(1) : '0'
    };
  }).sort((a, b) => b.completedInterviews - a.completedInterviews);

  res.json({
    interviewsThisWeek,
    averageConfidence: avgConfidence,
    mostInteractiveInterviewer: interviewerMetrics[0] || null,
    interviewerMetrics
  });
});

router.get('/ai-practice-stats', requireAdmin, async (req, res) => {
  const users = await User.find({ role: 'student' }).lean();

  const stats = { totalSessions: 0, studentCount: 0, topicCounts: {} };

  users.forEach(s => {
    const sessions = s.aiPracticeSessions || 0;
    if (sessions > 0) stats.studentCount++;
    stats.totalSessions += sessions;

    const topics = s.aiPracticeTopics || [];
    topics.forEach(t => {
      stats.topicCounts[t] = (stats.topicCounts[t] || 0) + 1;
    });
  });

  const topTopics = Object.entries(stats.topicCounts)
    .map(([topic, count]) => ({ topic, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  res.json({ totalSessions: stats.totalSessions, studentCount: stats.studentCount, topTopics });
});

router.post('/create-admin', requireAdmin, async (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password) return res.status(400).json({ error: 'Name, email, and password required' });

  const existing = await User.findOne({ email }).lean();
  if (existing) return res.status(400).json({ error: 'Email already exists' });

  const hashedPassword = await bcrypt.hash(password, 10);
  const newAdmin = await User.create({
    id: `admin-${Date.now()}`,
    role: 'admin',
    name,
    email,
    phone: '',
    password: hashedPassword,
    createdAt: new Date().toISOString()
  });

  const safeAdmin = newAdmin.toObject();
  delete safeAdmin.password;
  res.status(201).json({ message: 'Admin created', admin: safeAdmin });
});

module.exports = router;
