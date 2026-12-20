
const express = require('express');
const router = express.Router();

const {
    getCourses,
    getCourse,
    createCourse,
    updateCourse,
    deleteCourse,
    updateCourseStatus
} = require('../controllers/courseController');

const { protect, adminOnly } = require('../middleware/authMiddleware');

router.get('/', getCourses);
router.get('/:id', getCourse);

router.post('/', protect, adminOnly, createCourse);
router.put('/:id', protect, adminOnly, updateCourse);
router.delete('/:id', protect, adminOnly, deleteCourse);
router.patch('/:id/status', protect, adminOnly, updateCourseStatus);

module.exports = router;
