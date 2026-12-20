
const mongoose = require('mongoose');

const bookingSchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    course: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Course',
        required: true
    },
    status: {
        type: String,
        enum: ['Pending', 'Confirmed', 'Cancelled', 'Failed', 'Expired'],
        default: 'Pending'
    },
    amount: {
        type: Number,
        required: true
    },
    expiresAt: {
        type: Date
    }
}, { timestamps: true });

bookingSchema.index(
    { user: 1, course: 1 },
    {
        unique: true,
        partialFilterExpression: {
            status: { $in: ['Pending', 'Confirmed'] }
        }
    }
);

module.exports = mongoose.model('Booking', bookingSchema);
