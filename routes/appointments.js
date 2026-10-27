const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const Appointment = require('../models/Appointment');
const Doctor = require('../models/Doctor');
const Activity = require('../models/Activity');
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/roleAuth');

async function logActivity(type, message, userId, relatedModel, relatedId) {
  try { await Activity.create({ type, message, user: userId, relatedModel, relatedId }); } catch (e) { console.error('Activity log error:', e.message); }
}

async function checkConflict(doctorId, date, startTime, endTime, excludeId = null) {
  const query = {
    doctor: doctorId,
    date: new Date(date),
    status: { $nin: ['Cancelled', 'No Show'] },
    $or: [
      { startTime: { $lt: endTime }, endTime: { $gt: startTime } }
    ]
  };
  if (excludeId) query._id = { $ne: excludeId };
  return Appointment.findOne(query);
}

// GET /api/appointments/available-slots  — must be before /:id
router.get('/available-slots', protect, async (req, res) => {
  try {
    const { doctorId, date } = req.query;
    if (!doctorId || !date) return res.status(400).json({ message: 'doctorId and date are required' });

    const doctor = await Doctor.findById(doctorId);
    if (!doctor) return res.status(404).json({ message: 'Doctor not found' });

    const dayOfWeek = new Date(date).toLocaleDateString('en-US', { weekday: 'long' });
    const dayAvailability = doctor.availability.find(a => a.day === dayOfWeek);
    if (!dayAvailability) return res.json([]);

    // Generate 30-min slots
    const slots = [];
    let current = dayAvailability.startTime;
    while (current < dayAvailability.endTime) {
      const h = parseInt(current.split(':')[0]);
      const m = parseInt(current.split(':')[1]);
      const endH = m + 30 >= 60 ? h + 1 : h;
      const endM = (m + 30) % 60;
      const slotEnd = `${String(endH).padStart(2, '0')}:${String(endM).padStart(2, '0')}`;
      if (slotEnd <= dayAvailability.endTime) {
        slots.push({ startTime: current, endTime: slotEnd });
      }
      current = slotEnd;
    }

    // Remove booked slots
    const booked = await Appointment.find({
      doctor: doctorId,
      date: new Date(date),
      status: { $nin: ['Cancelled', 'No Show'] }
    }).select('startTime endTime');

    const available = slots.filter(slot => {
      return !booked.some(b => b.startTime < slot.endTime && b.endTime > slot.startTime);
    });

    res.json(available);
  } catch (error) {
    console.error('Available slots error:', error);
    res.status(500).json({ message: 'Error fetching available slots' });
  }
});

// GET /api/appointments
router.get('/', protect, async (req, res) => {
  try {
    const { patient, doctor, date, status, search, page = 1, limit = 10 } = req.query;
    const query = {};

    if (patient) query.patient = patient;
    if (doctor) query.doctor = doctor;
    if (status) query.status = status;
    if (date) {
      const d = new Date(date);
      d.setHours(0, 0, 0, 0);
      const next = new Date(d);
      next.setDate(next.getDate() + 1);
      query.date = { $gte: d, $lt: next };
    }

    // Doctors see only their own appointments
    if (req.user.role === 'doctor' && req.user.linkedDoctor) {
      query.doctor = req.user.linkedDoctor;
    }

    // Patients see only their own appointments
    if (req.user.role === 'patient') {
      if (!req.user.linkedPatient) {
        return res.json({ data: [], pagination: { total: 0, page: 1, pages: 0, limit: parseInt(limit) } });
      }
      query.patient = req.user.linkedPatient;
    }

    const total = await Appointment.countDocuments(query);
    const appointments = await Appointment.find(query)
      .populate('patient', 'firstName lastName patientId phone')
      .populate('doctor', 'firstName lastName employeeId specialization department')
      .sort({ date: -1, startTime: -1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit));

    res.json({
      data: appointments,
      pagination: { total, page: parseInt(page), pages: Math.ceil(total / limit), limit: parseInt(limit) }
    });
  } catch (error) {
    res.status(500).json({ message: 'Error fetching appointments' });
  }
});

// GET /api/appointments/:id
router.get('/:id', protect, async (req, res) => {
  try {
    const appointment = await Appointment.findById(req.params.id)
      .populate('patient', 'firstName lastName patientId phone email dateOfBirth gender')
      .populate('doctor', 'firstName lastName employeeId specialization department consultationFee');
    if (!appointment) return res.status(404).json({ message: 'Appointment not found' });

    if (req.user.role === 'patient') {
      if (!req.user.linkedPatient || appointment.patient._id.toString() !== req.user.linkedPatient.toString()) {
        return res.status(403).json({ message: 'Access denied: You can only view your own appointments' });
      }
    }
    if (req.user.role === 'doctor' && req.user.linkedDoctor) {
      if (appointment.doctor._id.toString() !== req.user.linkedDoctor.toString()) {
        return res.status(403).json({ message: 'Access denied: You can only view your own assigned appointments' });
      }
    }

    res.json(appointment);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching appointment' });
  }
});

// POST /api/appointments
router.post('/', protect, authorize('admin', 'receptionist', 'doctor', 'patient'), [
  body('doctor').notEmpty().withMessage('Doctor is required'),
  body('date').notEmpty().withMessage('Date is required'),
  body('startTime').notEmpty().withMessage('Start time is required'),
  body('endTime').notEmpty().withMessage('End time is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ message: errors.array()[0].msg });

    let { patient, doctor, date, startTime, endTime } = req.body;

    if (req.user.role === 'patient') {
      if (!req.user.linkedPatient) {
        return res.status(400).json({ message: 'No patient record linked to this account' });
      }
      patient = req.user.linkedPatient;
    } else if (!patient) {
      return res.status(400).json({ message: 'Patient is required' });
    }

    // Conflict check
    const conflict = await checkConflict(doctor, date, startTime, endTime);
    if (conflict) {
      return res.status(409).json({ message: `Time slot conflicts with existing appointment (${conflict.appointmentId}: ${conflict.startTime}-${conflict.endTime})` });
    }

    const doctorDoc = await Doctor.findById(doctor);
    const appointment = await Appointment.create({
      ...req.body,
      patient,
      department: req.body.department || (doctorDoc ? doctorDoc.department : ''),
      createdBy: req.user._id
    });

    await logActivity('appointment_booked', `Appointment ${appointment.appointmentId} booked`, req.user._id, 'Appointment', appointment._id);

    const populated = await Appointment.findById(appointment._id)
      .populate('patient', 'firstName lastName patientId')
      .populate('doctor', 'firstName lastName specialization');

    res.status(201).json(populated);
  } catch (error) {
    console.error('Create appointment error:', error);
    res.status(500).json({ message: 'Error creating appointment' });
  }
});

// PUT /api/appointments/:id
router.put('/:id', protect, authorize('admin', 'receptionist'), async (req, res) => {
  try {
    const existing = await Appointment.findById(req.params.id);
    if (!existing) return res.status(404).json({ message: 'Appointment not found' });

    const { doctor, date, startTime, endTime } = req.body;
    if (date || startTime || endTime) {
      const conflict = await checkConflict(
        doctor || existing.doctor,
        date || existing.date,
        startTime || existing.startTime,
        endTime || existing.endTime,
        existing._id
      );
      if (conflict) {
        return res.status(409).json({ message: `Time slot conflicts with existing appointment (${conflict.appointmentId})` });
      }
    }

    const updated = await Appointment.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true })
      .populate('patient', 'firstName lastName patientId')
      .populate('doctor', 'firstName lastName specialization');
    res.json(updated);
  } catch (error) {
    res.status(500).json({ message: 'Error updating appointment' });
  }
});

// PATCH /api/appointments/:id/status
router.patch('/:id/status', protect, authorize('admin', 'receptionist', 'doctor', 'patient'), async (req, res) => {
  try {
    const { status, cancelReason } = req.body;
    if (!status) return res.status(400).json({ message: 'Status is required' });

    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) return res.status(404).json({ message: 'Appointment not found' });

    // Patients can only cancel their own appointments
    if (req.user.role === 'patient') {
      if (!req.user.linkedPatient || appointment.patient.toString() !== req.user.linkedPatient.toString()) {
        return res.status(403).json({ message: 'Access denied: You can only update your own appointments' });
      }
      if (status !== 'Cancelled') {
        return res.status(403).json({ message: 'Patients can only cancel appointments' });
      }
    }

    // Doctors can only update their own
    if (req.user.role === 'doctor' && req.user.linkedDoctor) {
      if (appointment.doctor.toString() !== req.user.linkedDoctor.toString()) {
        return res.status(403).json({ message: 'You can only update your own appointments' });
      }
    }

    appointment.status = status;
    if (status === 'Cancelled') {
      appointment.cancelledBy = req.user._id;
      appointment.cancelReason = cancelReason || '';
      await logActivity('appointment_cancelled', `Appointment ${appointment.appointmentId} cancelled`, req.user._id, 'Appointment', appointment._id);
    }
    if (status === 'Completed') {
      await logActivity('appointment_completed', `Appointment ${appointment.appointmentId} completed`, req.user._id, 'Appointment', appointment._id);
    }

    await appointment.save();
    res.json(appointment);
  } catch (error) {
    res.status(500).json({ message: 'Error updating appointment status' });
  }
});

module.exports = router;
