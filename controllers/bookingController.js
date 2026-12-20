
const mongoose = require('mongoose');
const Booking = require('../models/Booking');
const Course = require('../models/Course');

exports.createBooking = async (req, res) => {
    const session = await mongoose.startSession();

    try {
        let booking;

        await session.withTransaction(async () => {
            const course = await Course.findOneAndUpdate(
                {
                    _id: req.body.courseId,
                    status: 'published',
                    date: { $gt: new Date() },
                    $expr: { $lt: ['$bookedSeats', '$capacity'] }
                },
                { $inc: { bookedSeats: 1 } },
                { new: true, session }
            );

            if (!course) {
                throw new Error('Course unavailable or no seats remaining');
            }

            const existing = await Booking.findOne({
                user: req.user._id,
                course: course._id,
                status: { $in: ['Pending', 'Confirmed'] }
            }).session(session);

            if (existing) {
                throw new Error('You already have an active booking');
            }

            booking = await Booking.create([{
                user: req.user._id,
                course: course._id,
                amount: course.price,
                status: 'Pending',
                expiresAt: new Date(Date.now() + 15 * 60 * 1000)
            }], { session });

            booking = booking[0];
        });

        res.status(201).json({
            message: 'Seat reserved. Complete payment within 15 minutes.',
            booking
        });
    } catch (error) {
        res.status(400).json({ message: error.message });
    } finally {
        await session.endSession();
    }
};

exports.getMyBookings = async (req, res) => {
    const bookings = await Booking.find({
        user: req.user._id
    })
        .populate('course')
        .sort({ createdAt: -1 });

    res.json(bookings);
};

exports.cancelBooking = async (req, res) => {
    const session = await mongoose.startSession();

    try {
        await session.withTransaction(async () => {
            const booking = await Booking.findOne({
                _id: req.params.id,
                user: req.user._id,
                status: { $in: ['Pending', 'Confirmed'] }
            }).session(session);

            if (!booking) {
                throw new Error('Active booking not found');
            }

            booking.status = 'Cancelled';
            await booking.save({ session });

            await Course.updateOne(
                { _id: booking.course },
                { $inc: { bookedSeats: -1 } },
                { session }
            );
        });

        res.json({ message: 'Booking cancelled successfully' });
    } catch (error) {
        res.status(400).json({ message: error.message });
    } finally {
        await session.endSession();
    }
};
