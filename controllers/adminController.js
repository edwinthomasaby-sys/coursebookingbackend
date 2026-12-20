
const Booking = require('../models/Booking');
const Payment = require('../models/Payment');
const Course = require('../models/Course');
const User = require('../models/User');

exports.getDashboard = async (req, res) => {
    const [
        totalUsers,
        totalCourses,
        totalBookings,
        totalPayments,
        revenue
    ] = await Promise.all([
        User.countDocuments({ role: 'user' }),
        Course.countDocuments(),
        Booking.countDocuments(),
        Payment.countDocuments({ status: 'Success' }),
        Payment.aggregate([
            { $match: { status: 'Success' } },
            { $group: { _id: null, total: { $sum: '$amount' } } }
        ])
    ]);

    res.json({
        totalUsers,
        totalCourses,
        totalBookings,
        successfulPayments: totalPayments,
        totalRevenue: revenue[0]?.total || 0
    });
};

exports.getAllBookings = async (req, res) => {
    const bookings = await Booking.find()
        .populate('user', 'name email')
        .populate('course', 'title date price')
        .sort({ createdAt: -1 });

    res.json(bookings);
};

exports.getAllPayments = async (req, res) => {
    const payments = await Payment.find()
        .populate('user', 'name email')
        .populate('booking')
        .sort({ createdAt: -1 });

    res.json(payments);
};
