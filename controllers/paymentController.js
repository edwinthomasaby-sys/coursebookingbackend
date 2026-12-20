
const crypto = require('crypto');
const mongoose = require('mongoose');
const razorpay = require('../config/razorpay');
const Booking = require('../models/Booking');
const Payment = require('../models/Payment');
const Course = require('../models/Course');

exports.createOrder = async (req, res) => {
    const booking = await Booking.findOne({
        _id: req.body.bookingId,
        user: req.user._id,
        status: 'Pending',
        expiresAt: { $gt: new Date() }
    });

    if (!booking) {
        return res.status(400).json({
            message: 'Booking unavailable or expired'
        });
    }

    const existingPayment = await Payment.findOne({
        booking: booking._id,
        status: { $in: ['Created', 'Pending', 'Success'] }
    });

    if (existingPayment) {
        return res.status(409).json({
            message: 'Payment already initiated for this booking'
        });
    }

    const order = await razorpay.orders.create({
        amount: Math.round(booking.amount * 100),
        currency: 'INR',
        receipt: booking._id.toString()
    });

    const payment = await Payment.create({
        booking: booking._id,
        user: req.user._id,
        razorpayOrderId: order.id,
        amount: booking.amount,
        status: 'Created'
    });

    res.status(201).json({
        message: 'Payment order created',
        order,
        payment
    });
};

const confirmPayment = async (orderId, paymentId) => {
    const session = await mongoose.startSession();

    try {
        await session.withTransaction(async () => {
            const payment = await Payment.findOne({
                razorpayOrderId: orderId
            }).session(session);

            if (!payment) throw new Error('Payment record not found');

            if (payment.status === 'Success') return;

            if (payment.status === 'Failed' || payment.status === 'Cancelled') {
                throw new Error('Payment is not eligible for confirmation');
            }

            const booking = await Booking.findOne({
                _id: payment.booking,
                status: 'Pending',
                expiresAt: { $gt: new Date() }
            }).session(session);

            if (!booking) {
                throw new Error('Booking expired or unavailable');
            }

            payment.status = 'Success';
            payment.razorpayPaymentId = paymentId;
            await payment.save({ session });

            booking.status = 'Confirmed';
            await booking.save({ session });
        });
    } finally {
        await session.endSession();
    }
};

exports.verifyPayment = async (req, res) => {
    const {
        razorpay_order_id,
        razorpay_payment_id,
        razorpay_signature
    } = req.body;

    const payment = await Payment.findOne({
        razorpayOrderId: razorpay_order_id,
        user: req.user._id
    });

    if (!payment) {
        return res.status(404).json({
            message: 'Payment not found'
        });
    }

    const expectedSignature = crypto
        .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
        .update(`${razorpay_order_id}|${razorpay_payment_id}`)
        .digest('hex');

    const valid = (a, b) => {
        const first = Buffer.from(a);
        const second = Buffer.from(b);

        return first.length === second.length &&
            crypto.timingSafeEqual(first, second);
    };

    if (!valid(expectedSignature, razorpay_signature || '')) {
        return res.status(400).json({
            message: 'Invalid payment signature'
        });
    }

    try {
        await confirmPayment(razorpay_order_id, razorpay_payment_id);

        res.json({
            message: 'Payment verified successfully'
        });
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
};

exports.razorpayWebhook = async (req, res) => {
    console.log('[Razorpay webhook] Request received');

    if (!Buffer.isBuffer(req.body)) {
        console.error('[Razorpay webhook] Signature verification failed: raw request body unavailable');
        return res.status(400).send('Invalid webhook body');
    }

    const signature = req.headers['x-razorpay-signature'];

    let expectedSignature;
    try {
        expectedSignature = crypto
            .createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET)
            .update(req.body)
            .digest('hex');
    } catch (error) {
        const details = error instanceof Error
            ? `${error.name}: ${error.message}`
            : 'Unknown error';
        console.error('[Razorpay webhook] Signature verification failed:', details);
        return res.status(500).send('Webhook signature verification unavailable');
    }

    const first = Buffer.from(signature || '');
    const second = Buffer.from(expectedSignature);

    if (
        first.length !== second.length ||
        !crypto.timingSafeEqual(first, second)
    ) {
        console.warn('[Razorpay webhook] Signature verification failed');
        return res.status(400).send('Invalid webhook signature');
    }

    console.log('[Razorpay webhook] Signature verification succeeded');

    let event;
    try {
        event = JSON.parse(req.body.toString());
    } catch (error) {
        const details = error instanceof Error
            ? `${error.name}: ${error.message}`
            : 'Unknown parsing error';
        console.error('[Razorpay webhook] Payload parsing failed:', details);
        return res.status(400).send('Invalid webhook JSON');
    }

    const eventType = typeof event?.event === 'string' &&
        /^[a-z0-9._-]{1,64}$/i.test(event.event)
        ? event.event
        : 'unknown';
    console.log('[Razorpay webhook] Event type:', eventType);

    const paymentEntity = event?.payload?.payment?.entity;

    if (!paymentEntity) {
        return res.json({ received: true });
    }

    try {
        if (event.event === 'payment.captured') {
            await confirmPayment(
                paymentEntity.order_id,
                paymentEntity.id
            );
        }

        if (event.event === 'payment.failed') {
            const session = await mongoose.startSession();

            try {
                await session.withTransaction(async () => {
                    const payment = await Payment.findOne({
                        razorpayOrderId: paymentEntity.order_id
                    }).session(session);

                    if (!payment || payment.status === 'Success') return;

                    const booking = await Booking.findOne({
                        _id: payment.booking,
                        status: 'Pending'
                    }).session(session);

                    payment.status = 'Failed';
                    await payment.save({ session });

                    if (booking) {
                        booking.status = 'Failed';
                        await booking.save({ session });

                        await Course.updateOne(
                            { _id: booking.course },
                            { $inc: { bookedSeats: -1 } },
                            { session }
                        );
                    }
                });
            } finally {
                await session.endSession();
            }
        }

        res.json({ received: true });
    } catch (error) {
        const details = error instanceof Error
            ? `${error.name}: ${error.message}`
            : 'Unknown error';
        console.error('[Razorpay webhook] Processing failed:', details);
        res.status(500).json({
            message: 'Webhook processing failed'
        });
    }
};

exports.getMyPayments = async (req, res) => {
    const payments = await Payment.find({
        user: req.user._id
    })
        .populate('booking')
        .sort({ createdAt: -1 });

    res.json(payments);
};
