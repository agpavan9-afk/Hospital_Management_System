const mongoose = require('mongoose');
const Counter = require('./Counter');

const doctorSchema = new mongoose.Schema({
  employeeId: { type: String, unique: true },
  firstName: { type: String, required: true, trim: true },
  lastName: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, trim: true, lowercase: true },
  phone: { type: String, required: true },
  gender: { type: String, enum: ['Male', 'Female', 'Other'] },
  dateOfBirth: Date,
  specialization: { type: String, required: true },
  department: {
    type: String, required: true,
    enum: ['General Medicine', 'Cardiology', 'Orthopedics', 'Pediatrics', 'Neurology', 'Dermatology', 'ENT', 'Ophthalmology', 'Gynecology', 'Psychiatry', 'Surgery', 'Emergency']
  },
  qualifications: [String],
  experience: Number,
  consultationFee: { type: Number, required: true },
  availability: [{
    day: { type: String, enum: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] },
    startTime: String,
    endTime: String
  }],
  status: { type: String, enum: ['active', 'inactive', 'on-leave'], default: 'active' },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
}, { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } });

doctorSchema.virtual('fullName').get(function () {
  return `${this.firstName} ${this.lastName}`;
});

doctorSchema.pre('save', async function (next) {
  if (this.employeeId) return next();
  this.employeeId = await Counter.getNextId('doctor', 'D-');
  next();
});

module.exports = mongoose.model('Doctor', doctorSchema);
