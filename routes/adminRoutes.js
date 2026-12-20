
const express = require('express');
const router = express.Router();

const {
    getDashboard,
    getAllBookings,
    getAllPayments
} = require('../controllers/adminController');

const { protect, adminOnly } = require('../middleware/authMiddleware');

router.use(protect, adminOnly);

router.get('/dashboard', getDashboard);
router.get('/bookings', getAllBookings);
router.get('/payments', getAllPayments);

module.exports = router;
