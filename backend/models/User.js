const mongoose = require('mongoose');

const UserSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true, index: true },
  role: { type: String, enum: ['student', 'interviewer', 'admin'], required: true, index: true },
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true, index: true },
  phone: { type: String, default: '' },
  password: { type: String, required: true },
  college: { type: String, default: '' },
  course: { type: String, default: '' },
  company: { type: String, default: '' },
  experience: { type: String, default: '' },
  yearsOfExperience: { type: Number, default: 0 },
  specialization: { type: String, default: '' },
  status: { type: String, default: 'active' },
  proofOfWork: {
    fileName: String,
    filePath: String,
    mimeType: String,
    uploadedAt: String
  },
  resumes: { type: Array, default: [] },
  aiPracticeSessions: { type: Number, default: 0 },
  aiPracticeTopics: { type: Array, default: [] },
  lastActive: { type: String, default: null },
  createdAt: { type: String, default: () => new Date().toISOString() }
}, { versionKey: false });

module.exports = mongoose.models.User || mongoose.model('User', UserSchema);
