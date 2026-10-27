const mongoose = require('mongoose');

const activitySchema = new mongoose.Schema({
  type: {
    type: String, required: true,
    enum: ['patient_registered', 'appointment_booked', 'appointment_completed', 'appointment_cancelled',
      'prescription_created', 'bill_generated', 'bill_paid', 'medicine_added', 'medicine_low_stock',
      'doctor_added', 'user_login']
  },
  message: { type: String, required: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  relatedModel: String,
  relatedId: mongoose.Schema.Types.ObjectId
}, { timestamps: { createdAt: true, updatedAt: false } });

module.exports = mongoose.model('Activity', activitySchema);
