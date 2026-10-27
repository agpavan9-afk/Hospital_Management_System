const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const Doctor = require('../models/Doctor');
const User = require('../models/User');
const Activity = require('../models/Activity');
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/roleAuth');

async function logActivity(type, message, userId, relatedModel, relatedId) {
  try { await Activity.create({ type, message, user: userId, relatedModel, relatedId }); } catch (e) { console.error('Activity log error:', e.message); }
}

// GET /api/doctors
router.get('/', protect, async (req, res) => {
  try {
    const { search, department, status, page = 1, limit = 10 } = req.query;
    const query = {};

    if (department) query.department = department;
    if (status) query.status = status;
    if (search) {
      query.$or = [
        { firstName: { $regex: search, $options: 'i' } },
        { lastName: { $regex: search, $options: 'i' } },
        { employeeId: { $regex: search, $options: 'i' } },
        { specialization: { $regex: search, $options: 'i' } }
      ];
    }

    const total = await Doctor.countDocuments(query);
    const doctors = await Doctor.find(query)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit));

    res.json({
      data: doctors,
      pagination: { total, page: parseInt(page), pages: Math.ceil(total / limit), limit: parseInt(limit) }
    });
  } catch (error) {
    res.status(500).json({ message: 'Error fetching doctors' });
  }
});

// GET /api/doctors/:id
router.get('/:id', protect, async (req, res) => {
  try {
    const doctor = await Doctor.findById(req.params.id);
    if (!doctor) return res.status(404).json({ message: 'Doctor not found' });
    res.json(doctor);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching doctor' });
  }
});

// POST /api/doctors
router.post('/', protect, authorize('admin'), [
  body('firstName').trim().notEmpty().withMessage('First name is required'),
  body('lastName').trim().notEmpty().withMessage('Last name is required'),
  body('email').isEmail().withMessage('Valid email is required'),
  body('phone').trim().notEmpty().withMessage('Phone is required'),
  body('specialization').trim().notEmpty().withMessage('Specialization is required'),
  body('department').notEmpty().withMessage('Department is required'),
  body('consultationFee').isNumeric().withMessage('Consultation fee is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ message: errors.array()[0].msg });

    const doctorData = { ...req.body };
    if (typeof doctorData.qualifications === 'string') {
      doctorData.qualifications = doctorData.qualifications.split(',').map(s => s.trim()).filter(Boolean);
    }

    const doctor = await Doctor.create(doctorData);

    // Optionally create user account
    if (req.body.createAccount && req.body.username && req.body.password) {
      const user = await User.create({
        username: req.body.username,
        email: req.body.email,
        password: req.body.password,
        role: 'doctor',
        firstName: req.body.firstName,
        lastName: req.body.lastName,
        linkedDoctor: doctor._id
      });
      doctor.userId = user._id;
      await doctor.save();
    }

    await logActivity('doctor_added', `Dr. ${doctor.firstName} ${doctor.lastName} added to ${doctor.department}`, req.user._id, 'Doctor', doctor._id);
    res.status(201).json(doctor);
  } catch (error) {
    console.error('Create doctor error:', error);
    if (error.code === 11000) return res.status(400).json({ message: 'Email already exists' });
    res.status(500).json({ message: 'Error creating doctor' });
  }
});

// PUT /api/doctors/:id
router.put('/:id', protect, authorize('admin'), async (req, res) => {
  try {
    const updateData = { ...req.body };
    delete updateData.employeeId;
    if (typeof updateData.qualifications === 'string') {
      updateData.qualifications = updateData.qualifications.split(',').map(s => s.trim()).filter(Boolean);
    }

    const doctor = await Doctor.findByIdAndUpdate(req.params.id, updateData, { new: true, runValidators: true });
    if (!doctor) return res.status(404).json({ message: 'Doctor not found' });
    res.json(doctor);
  } catch (error) {
    res.status(500).json({ message: 'Error updating doctor' });
  }
});

// DELETE /api/doctors/:id (soft delete)
router.delete('/:id', protect, authorize('admin'), async (req, res) => {
  try {
    const doctor = await Doctor.findByIdAndUpdate(req.params.id, { status: 'inactive' }, { new: true });
    if (!doctor) return res.status(404).json({ message: 'Doctor not found' });

    if (doctor.userId) {
      await User.findByIdAndUpdate(doctor.userId, { isActive: false });
    }

    await logActivity('doctor_added', `Dr. ${doctor.firstName} ${doctor.lastName} deactivated`, req.user._id, 'Doctor', doctor._id);
    res.json({ message: 'Doctor deactivated successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Error deactivating doctor' });
  }
});

// GET /api/doctors/:id/availability
router.get('/:id/availability', protect, async (req, res) => {
  try {
    const doctor = await Doctor.findById(req.params.id).select('availability firstName lastName');
    if (!doctor) return res.status(404).json({ message: 'Doctor not found' });
    res.json(doctor.availability);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching availability' });
  }
});

module.exports = router;
