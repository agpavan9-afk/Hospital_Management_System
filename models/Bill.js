const mongoose = require('mongoose');
const Counter = require('./Counter');

const billSchema = new mongoose.Schema({
  billId: { type: String, unique: true },
  patient: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true },
  appointment: { type: mongoose.Schema.Types.ObjectId, ref: 'Appointment' },
  items: [{
    description: { type: String, required: true },
    category: { type: String, enum: ['Consultation', 'Medicine', 'Lab Test', 'Room Charges', 'Surgery', 'Other'], default: 'Other' },
    quantity: { type: Number, default: 1 },
    unitPrice: { type: Number, required: true },
    amount: { type: Number, required: true }
  }],
  totalAmount: { type: Number, required: true },
  discount: { type: Number, default: 0 },
  tax: { type: Number, default: 0 },
  netAmount: { type: Number, required: true },
  status: { type: String, enum: ['Pending', 'Paid', 'Partially Paid', 'Cancelled', 'Refunded'], default: 'Pending' },
  paymentMethod: { type: String, enum: ['Cash', 'Card', 'Insurance', 'Online', 'Other'] },
  paymentDate: Date,
  paidAmount: { type: Number, default: 0 },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
}, { timestamps: true });

billSchema.pre('save', async function (next) {
  if (this.billId) return next();
  this.billId = await Counter.getNextId('bill', 'B-');
  next();
});

module.exports = mongoose.model('Bill', billSchema);
