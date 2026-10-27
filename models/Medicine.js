const mongoose = require('mongoose');
const Counter = require('./Counter');

const medicineSchema = new mongoose.Schema({
  medicineId: { type: String, unique: true },
  name: { type: String, required: true, trim: true },
  genericName: { type: String, trim: true },
  category: {
    type: String,
    enum: ['Tablet', 'Capsule', 'Syrup', 'Injection', 'Ointment', 'Drops', 'Inhaler', 'Supplement', 'Other'],
    required: true
  },
  manufacturer: String,
  unitPrice: { type: Number, required: true },
  stockQuantity: { type: Number, required: true, default: 0 },
  reorderLevel: { type: Number, default: 50 },
  expiryDate: Date,
  batchNumber: String,
  description: String,
  requiresPrescription: { type: Boolean, default: true },
  status: { type: String, enum: ['Available', 'Out of Stock', 'Discontinued', 'Expired'], default: 'Available' }
}, { timestamps: true });

medicineSchema.pre('save', async function (next) {
  if (this.medicineId) return next();
  this.medicineId = await Counter.getNextId('medicine', 'MED-');
  next();
});

module.exports = mongoose.model('Medicine', medicineSchema);
