const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const User = require('../models/User');
const Patient = require('../models/Patient');
const Activity = require('../models/Activity');
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/roleAuth');

async function logActivity(type, message, userId, relatedModel, relatedId) {
  try { await Activity.create({ type, message, user: userId, relatedModel, relatedId }); } catch (e) { console.error('Activity log error:', e.message); }
}

// POST /api/auth/login
router.post('/login', [
  body('username').trim().notEmpty().withMessage('Username is required'),
  body('password').notEmpty().withMessage('Password is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ message: errors.array()[0].msg });

    const { username, password } = req.body;
    const user = await User.findOne({ username: username.toLowerCase() });
    if (!user) return res.status(401).json({ message: 'Invalid credentials' });
    if (!user.isActive) return res.status(401).json({ message: 'Account has been deactivated' });
    if (user.approvalStatus === 'pending') {
      // Auto-approve on login for patient self-registrations to ensure immediate access
      if (user.role === 'patient') {
        user.approvalStatus = 'approved';
        user.isActive = true;
        await user.save();
      } else {
        return res.status(403).json({ message: 'Account pending approval. Please contact the administrator.' });
      }
    }
    if (user.approvalStatus === 'rejected') return res.status(403).json({ message: 'Account registration was not approved.' });

    const isMatch = await user.comparePassword(password);
    if (!isMatch) return res.status(401).json({ message: 'Invalid credentials' });

    const token = jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '24h' });

    try { await logActivity('user_login', `${user.firstName} ${user.lastName} logged in`, user._id, 'User', user._id); } catch (e) {}

    res.json({
      token,
      user: {
        id: user._id,
        username: user.username,
        role: user.role,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        linkedDoctor: user.linkedDoctor,
        linkedPatient: user.linkedPatient
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ message: 'Server error during login' });
  }
});

// GET /api/auth/me
router.get('/me', protect, async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('-password').populate('linkedDoctor').populate('linkedPatient');
    res.json(user);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// POST /api/auth/register-patient (Public patient self-registration)
router.post('/register-patient', [
  body('username').trim().notEmpty().withMessage('Username is required'),
  body('email').isEmail().withMessage('Valid email is required'),
  body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters'),
  body('confirmPassword').notEmpty().withMessage('Password confirmation is required'),
  body('firstName').trim().notEmpty().withMessage('First name is required'),
  body('lastName').trim().notEmpty().withMessage('First name is required'),
  body('dateOfBirth').notEmpty().withMessage('Date of birth is required'),
  body('gender').isIn(['Male', 'Female', 'Other']).withMessage('Valid gender is required'),
  body('phone').trim().notEmpty().withMessage('Phone is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ message: errors.array()[0].msg });

    const { username, email, password, confirmPassword, firstName, lastName, dateOfBirth, gender, phone, address, emergencyContact } = req.body;

    if (password !== confirmPassword) {
      return res.status(400).json({ message: 'Passwords do not match' });
    }

    const existingUser = await User.findOne({ $or: [{ username: username.toLowerCase() }, { email: email.toLowerCase() }] });
    if (existingUser) return res.status(400).json({ message: 'User with that username or email already exists' });

    // Create patient record
    const patientData = {
      firstName,
      lastName,
      dateOfBirth,
      gender,
      phone,
      email: email.toLowerCase(),
      address: address || {},
      emergencyContact: emergencyContact || {}
    };
    const patient = await Patient.create(patientData);

    // Create user account (auto-approved for immediate login)
    const user = await User.create({
      username: username.toLowerCase(),
      email: email.toLowerCase(),
      password,
      role: 'patient',
      firstName,
      lastName,
      phone,
      linkedPatient: patient._id,
      registrationSource: 'self',
      approvalStatus: 'approved',
      isActive: true
    });

    try { await logActivity('patient_registered', `Patient ${firstName} ${lastName} self-registered`, user._id, 'Patient', patient._id); } catch (e) {}

    res.status(201).json({
      message: 'Registration successful. You can now sign in with your credentials.',
      user: { id: user._id, username: user.username, role: user.role, approvalStatus: user.approvalStatus }
    });
  } catch (error) {
    console.error('Patient registration error:', error);
    res.status(500).json({ message: 'Server error during registration' });
  }
});

// POST /api/auth/register (Admin creates staff accounts)
router.post('/register', protect, authorize('admin'), [
  body('username').trim().notEmpty().withMessage('Username is required'),
  body('email').isEmail().withMessage('Valid email is required'),
  body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters'),
  body('confirmPassword').optional(),
  body('role').isIn(['admin', 'receptionist', 'doctor', 'pharmacist', 'patient', 'lab_staff', 'nurse']).withMessage('Valid role is required'),
  body('firstName').trim().notEmpty().withMessage('First name is required'),
  body('lastName').trim().notEmpty().withMessage('Last name is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ message: errors.array()[0].msg });

    const { username, email, password, confirmPassword, role, firstName, lastName, linkedDoctor, linkedPatient, phone } = req.body;

    if (confirmPassword && password !== confirmPassword) {
      return res.status(400).json({ message: 'Passwords do not match' });
    }

    // Prevent creating another admin without extra checks if needed - but admin only endpoint
    const existingUser = await User.findOne({ $or: [{ username: username.toLowerCase() }, { email: email.toLowerCase() }] });
    if (existingUser) return res.status(400).json({ message: 'User with that username or email already exists' });

    const user = await User.create({
      username: username.toLowerCase(),
      email: email.toLowerCase(),
      password,
      role,
      firstName,
      lastName,
      phone,
      linkedDoctor,
      linkedPatient,
      registrationSource: 'admin',
      approvalStatus: 'approved',
      isActive: true,
      approvedBy: req.user._id,
      approvedAt: new Date()
    });
    res.status(201).json({ message: 'User created successfully', user: user.toJSON() });
  } catch (error) {
    console.error('Register error:', error);
    res.status(500).json({ message: 'Server error during registration' });
  }
});

// GET /api/auth/pending (Admin lists pending accounts)
router.get('/pending', protect, authorize('admin'), async (req, res) => {
  try {
    const users = await User.find({ approvalStatus: 'pending' })
      .select('-password')
      .sort({ createdAt: -1 });
    res.json(users);
  } catch (error) {
    console.error('Pending users error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// GET /api/auth/users (Admin lists all users)
router.get('/users', protect, authorize('admin'), async (req, res) => {
  try {
    const users = await User.find({})
      .select('-password')
      .sort({ createdAt: -1 });
    res.json(users);
  } catch (error) {
    console.error('Users list error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// POST /api/auth/approve/:id (Admin approves pending accounts)
router.post('/approve/:id', protect, authorize('admin'), async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found' });
    user.approvalStatus = 'approved';
    user.isActive = true;
    user.approvedBy = req.user._id;
    user.approvedAt = new Date();
    await user.save();
    try { await logActivity('user_login', `Account approved for ${user.firstName} ${user.lastName}`, req.user._id, 'User', user._id); } catch (e) {}
    res.json({ message: 'Account approved successfully', user: user.toJSON() });
  } catch (error) {
    console.error('Approve error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// POST /api/auth/reject/:id (Admin rejects pending accounts)
router.post('/reject/:id', protect, authorize('admin'), async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found' });
    user.approvalStatus = 'rejected';
    user.isActive = false;
    await user.save();
    try { await logActivity('user_login', `Account rejected for ${user.firstName} ${user.lastName}`, req.user._id, 'User', user._id); } catch (e) {}
    res.json({ message: 'Account rejected', user: user.toJSON() });
  } catch (error) {
    console.error('Reject error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// POST /api/auth/toggle-status/:id (Admin activates/deactivates user)
router.post('/toggle-status/:id', protect, authorize('admin'), async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found' });
    if (user._id.toString() === req.user._id.toString()) {
      return res.status(400).json({ message: 'You cannot deactivate your own account' });
    }
    user.isActive = !user.isActive;
    await user.save();
    res.json({ message: `Account ${user.isActive ? 'activated' : 'deactivated'} successfully`, user: user.toJSON() });
  } catch (error) {
    console.error('Toggle status error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// PUT /api/auth/change-password
router.put('/change-password', protect, [
  body('currentPassword').notEmpty().withMessage('Current password is required'),
  body('newPassword').isLength({ min: 6 }).withMessage('New password must be at least 6 characters')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ message: errors.array()[0].msg });

    const user = await User.findById(req.user._id);
    const isMatch = await user.comparePassword(req.body.currentPassword);
    if (!isMatch) return res.status(400).json({ message: 'Current password is incorrect' });

    user.password = req.body.newPassword;
    await user.save();
    res.json({ message: 'Password changed successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
