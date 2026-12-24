const express = require('express');
const router = express.Router();
const bcrypt = require('bcrypt');
const multer = require('multer');
const path = require('path');

const User = require('../models/User');

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, path.join(__dirname, '../uploads/')),
  filename: (req, file, cb) => cb(null, `${Date.now()}-${file.originalname.replace(/\s+/g, '-')}`)
});

const interviewerProofUpload = multer({
  storage,
  limits: { fileSize: 6 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = ['application/pdf', 'image/jpeg', 'image/png'];
    if (!allowed.includes(file.mimetype)) {
      return cb(new Error('Only PDF/JPG/PNG proof files are allowed.'));
    }
    cb(null, true);
  }
});

const requireAuth = (req, res, next) => {
  if (!req.session?.user) {
    return res.status(401).json({ error: 'Not authenticated' });
  }
  next();
};

router.post('/register', async (req, res) => {
  const { role, name, email, phone, password, ...otherData } = req.body;
  if (!role || !name || !email || !password) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  const existing = await User.findOne({ email }).lean();
  if (existing) {
    return res.status(400).json({ error: 'Email already exists' });
  }

  try {
    const hashedPassword = await bcrypt.hash(password, 10);
    const newUser = await User.create({
      id: Date.now().toString(),
      role,
      name,
      email,
      phone: phone || '',
      password: hashedPassword,
      ...otherData,
      createdAt: new Date().toISOString()
    });

    const userWithoutPassword = newUser.toObject();
    delete userWithoutPassword.password;
    req.session.user = userWithoutPassword;

    res.status(201).json({ message: 'User registered successfully', user: userWithoutPassword });
  } catch {
    res.status(500).json({ error: 'Server error during registration' });
  }
});

router.post('/interviewer-profile', requireAuth, (req, res) => {
  interviewerProofUpload.single('proofOfWork')(req, res, async (uploadError) => {
    if (uploadError) {
      return res.status(400).json({ error: uploadError.message });
    }

    if (req.session.user.role !== 'interviewer') {
      return res.status(403).json({ error: 'Only interviewers can update this profile section.' });
    }

    const years = Number(req.body.yearsOfExperience);
    if (!Number.isFinite(years) || years < 0) {
      return res.status(400).json({ error: 'Years of experience must be a valid non-negative number.' });
    }

    const user = await User.findOne({ id: req.session.user.id });
    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }

    user.yearsOfExperience = years;
    if (req.file) {
      user.proofOfWork = {
        fileName: req.file.originalname,
        filePath: `/uploads/${req.file.filename}`,
        mimeType: req.file.mimetype,
        uploadedAt: new Date().toISOString()
      };
    }

    await user.save();
    const updatedUser = user.toObject();
    delete updatedUser.password;
    req.session.user = updatedUser;

    res.json({ message: 'Interviewer profile details saved.', user: updatedUser });
  });
});

router.post('/login', async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email });
  if (!user) {
    return res.status(401).json({ error: 'Invalid email or password' });
  }

  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) {
    return res.status(401).json({ error: 'Invalid email or password' });
  }

  const userWithoutPassword = user.toObject();
  delete userWithoutPassword.password;
  req.session.user = userWithoutPassword;

  res.json({ message: 'Logged in successfully', user: userWithoutPassword });
});

router.post('/logout', (req, res) => {
  req.session.destroy();
  res.json({ message: 'Logged out successfully' });
});

router.get('/me', async (req, res) => {
  if (!req.session?.user) {
    return res.status(401).json({ error: 'Not authenticated' });
  }

  const latest = await User.findOne({ id: req.session.user.id });
  if (!latest) {
    return res.status(401).json({ error: 'Session user no longer exists' });
  }

  const userWithoutPassword = latest.toObject();
  delete userWithoutPassword.password;
  req.session.user = userWithoutPassword;
  res.json({ user: userWithoutPassword });
});

router.get('/interviewers', async (req, res) => {
  const users = await User.find({ role: 'interviewer' }).lean();
  const interviewers = users.map(u => {
    const { password, ...publicData } = u;
    return publicData;
  });
  res.json({ interviewers });
});

module.exports = router;
