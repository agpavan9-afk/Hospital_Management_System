const mongoose = require('mongoose');
const Counter = require('./Counter');

const patientSchema = new mongoose.Schema({
  patientId: { type: String, unique: true },
  firstName: { type: String, required: true, trim: true },
  lastName: { type: String, required: true, trim: true },
  dateOfBirth: { type: Date, required: true },
  gender: { type: String, enum: ['Male', 'Female', 'Other'], required: true },
  bloodGroup: { type: String, enum: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Unknown'], default: 'Unknown' },
  phone: { type: String, required: true },
  email: { type: String, trim: true },
  address: {
    street: String,
    city: String,
    state: String,
    zipCode: String
  },
  emergencyContact: {
    name: String,
    relationship: String,
    phone: String
  },
  medicalInfo: {
    allergies: [String],
    chronicConditions: [String],
    currentMedications: [String]
  },
  insurance: {
    provider: String,
    policyNumber: String
  },
  status: { type: String, enum: ['active', 'inactive', 'deceased'], default: 'active' },
  registeredBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
}, { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } });

patientSchema.virtual('fullName').get(function () {
  return `${this.firstName} ${this.lastName}`;
});

patientSchema.pre('save', async function (next) {
  if (this.patientId) return next();
  this.patientId = await Counter.getNextId('patient', 'P-');
  next();
});

module.exports = mongoose.model('Patient', patientSchema);
