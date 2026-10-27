const mongoose = require('mongoose');
const Counter = require('./Counter');

const medicalRecordSchema = new mongoose.Schema({
  recordId: { type: String, unique: true },
  patient: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true },
  doctor: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', required: true },
  appointment: { type: mongoose.Schema.Types.ObjectId, ref: 'Appointment' },
  date: { type: Date, default: Date.now },
  symptoms: [String],
  diagnosis: { type: String, required: true },
  treatmentPlan: String,
  notes: String,
  vitals: {
    bloodPressure: String,
    heartRate: Number,
    temperature: Number,
    weight: Number,
    height: Number,
    oxygenSaturation: Number
  },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
}, { timestamps: true });

medicalRecordSchema.pre('save', async function (next) {
  if (this.recordId) return next();
  this.recordId = await Counter.getNextId('medicalRecord', 'MR-');
  next();
});

module.exports = mongoose.model('MedicalRecord', medicalRecordSchema);
