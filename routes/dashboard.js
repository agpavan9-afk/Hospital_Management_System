const express = require('express');
const router = express.Router();
const Patient = require('../models/Patient');
const Doctor = require('../models/Doctor');
const Appointment = require('../models/Appointment');
const Bill = require('../models/Bill');
const Medicine = require('../models/Medicine');
const Activity = require('../models/Activity');
const Prescription = require('../models/Prescription');
const { protect } = require('../middleware/auth');

// GET /api/dashboard/stats
router.get('/stats', protect, async (req, res) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const userRole = req.user.role;

    if (userRole === 'doctor' && req.user.linkedDoctor) {
      const docId = req.user.linkedDoctor;
      const [todayAppointments, totalAppointments, pendingAppointments, prescriptionsCount] = await Promise.all([
        Appointment.countDocuments({ doctor: docId, date: { $gte: today, $lt: tomorrow } }),
        Appointment.countDocuments({ doctor: docId }),
        Appointment.countDocuments({ doctor: docId, status: 'Scheduled' }),
        Prescription.countDocuments({ doctor: docId })
      ]);

      const todayAppointmentsList = await Appointment.find({ doctor: docId, date: { $gte: today, $lt: tomorrow } })
        .populate('patient', 'firstName lastName patientId phone')
        .sort({ startTime: 1 })
        .limit(10);

      const recentActivities = await Activity.find({ relatedModel: 'Appointment' })
        .sort({ createdAt: -1 })
        .limit(8)
        .populate('user', 'firstName lastName role');

      return res.json({
        role: 'doctor',
        todayAppointments,
        totalAppointments,
        pendingAppointments,
        prescriptionsCount,
        totalPatients: totalAppointments,
        totalDoctors: 1,
        admittedPatients: 0,
        pendingBills: 0,
        lowStockMedicines: 0,
        todayAppointmentsList,
        recentActivities,
        lowStockList: []
      });
    }

    if (userRole === 'pharmacist') {
      const [lowStockMedicines, totalMedicines, pendingPrescriptions, outOfStock] = await Promise.all([
        Medicine.countDocuments({ $expr: { $lte: ['$stockQuantity', '$reorderLevel'] }, status: 'Available' }),
        Medicine.countDocuments(),
        Prescription.countDocuments({ status: 'Pending' }),
        Medicine.countDocuments({ stockQuantity: { $lte: 0 } })
      ]);

      const lowStockList = await Medicine.find({ $expr: { $lte: ['$stockQuantity', '$reorderLevel'] } })
        .select('medicineId name stockQuantity reorderLevel unitPrice')
        .limit(10);

      const recentActivities = await Activity.find({ relatedModel: 'Medicine' })
        .sort({ createdAt: -1 })
        .limit(8)
        .populate('user', 'firstName lastName role');

      return res.json({
        role: 'pharmacist',
        lowStockMedicines,
        totalMedicines,
        pendingPrescriptions,
        outOfStock,
        totalPatients: 0,
        totalDoctors: 0,
        todayAppointments: 0,
        admittedPatients: 0,
        pendingBills: 0,
        lowStockList,
        recentActivities,
        todayAppointmentsList: []
      });
    }

    if (userRole === 'patient' && req.user.linkedPatient) {
      const patId = req.user.linkedPatient;
      const [myAppointmentsCount, myPrescriptionsCount, myPendingBillsCount] = await Promise.all([
        Appointment.countDocuments({ patient: patId }),
        Prescription.countDocuments({ patient: patId }),
        Bill.countDocuments({ patient: patId, status: 'Pending' })
      ]);

      const upcomingAppointments = await Appointment.find({ patient: patId, status: { $in: ['Scheduled', 'Confirmed'] } })
        .populate('doctor', 'firstName lastName specialization department')
        .sort({ date: 1, startTime: 1 })
        .limit(5);

      return res.json({
        role: 'patient',
        myAppointmentsCount,
        myPrescriptionsCount,
        myPendingBillsCount,
        todayAppointments: myAppointmentsCount,
        totalPatients: 1,
        totalDoctors: 0,
        admittedPatients: 0,
        pendingBills: myPendingBillsCount,
        lowStockMedicines: 0,
        todayAppointmentsList: upcomingAppointments,
        recentActivities: [],
        lowStockList: []
      });
    }

    // Default: Admin and Receptionist
    const [totalPatients, totalDoctors, todayAppointments, admittedPatients, pendingBills, lowStockMedicines, recentActivities] = await Promise.all([
      Patient.countDocuments({ status: 'active' }),
      Doctor.countDocuments({ status: 'active' }),
      Appointment.countDocuments({ date: { $gte: today, $lt: tomorrow } }),
      Patient.countDocuments({ status: 'active' }),
      Bill.countDocuments({ status: 'Pending' }),
      Medicine.countDocuments({ $expr: { $lte: ['$stockQuantity', '$reorderLevel'] }, status: 'Available' }),
      Activity.find().sort({ createdAt: -1 }).limit(10).populate('user', 'firstName lastName role')
    ]);

    // Get today's appointment details
    const todayAppointmentsList = await Appointment.find({ date: { $gte: today, $lt: tomorrow } })
      .populate('patient', 'firstName lastName patientId')
      .populate('doctor', 'firstName lastName specialization')
      .sort({ startTime: 1 })
      .limit(10);

    // Get low stock details
    const lowStockList = await Medicine.find({ $expr: { $lte: ['$stockQuantity', '$reorderLevel'] }, status: 'Available' })
      .select('medicineId name stockQuantity reorderLevel')
      .limit(10);

    res.json({
      role: userRole,
      totalPatients,
      totalDoctors,
      todayAppointments,
      admittedPatients,
      pendingBills,
      lowStockMedicines,
      recentActivities,
      todayAppointmentsList,
      lowStockList
    });
  } catch (error) {
    console.error('Dashboard error:', error);
    res.status(500).json({ message: 'Error fetching dashboard stats' });
  }
});

module.exports = router;
