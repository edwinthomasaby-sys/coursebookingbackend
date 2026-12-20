
const Course = require('../models/Course');

exports.getCourses = async (req, res) => {
    const { search, status, category } = req.query;

    const filter = {};

    if (search) {
        filter.$or = [
            { title: { $regex: search, $options: 'i' } },
            { description: { $regex: search, $options: 'i' } }
        ];
    }

    if (status) filter.status = status;

    const courses = await Course.find(filter).sort({ date: 1 });

    res.json(courses);
};

exports.getCourse = async (req, res) => {
    const course = await Course.findById(req.params.id);

    if (!course) {
        return res.status(404).json({
            message: 'Course not found'
        });
    }

    res.json(course);
};

exports.createCourse = async (req, res) => {
    const {
        title,
        description,
        price,
        date,
        capacity,
        status
    } = req.body;

    if (
        !title ||
        !description ||
        price === undefined ||
        !date ||
        capacity === undefined
    ) {
        return res.status(400).json({
            message: 'Please provide all required fields'
        });
    }

    if (Number(price) < 0 || Number(capacity) < 1) {
        return res.status(400).json({
            message: 'Invalid price or capacity'
        });
    }

    const course = await Course.create({
        title,
        description,
        price,
        date,
        capacity,
        status: status || 'draft'
    });

    res.status(201).json({
        message: 'Course created successfully',
        course
    });
};

exports.updateCourse = async (req, res) => {
    const course = await Course.findById(req.params.id);

    if (!course) {
        return res.status(404).json({
            message: 'Course not found'
        });
    }

    if (
        req.body.capacity !== undefined &&
        Number(req.body.capacity) < course.bookedSeats
    ) {
        return res.status(400).json({
            message: 'Capacity cannot be less than booked seats'
        });
    }

    Object.assign(course, req.body);

    await course.save();

    res.json({
        message: 'Course updated successfully',
        course
    });
};

exports.deleteCourse = async (req, res) => {
    const course = await Course.findById(req.params.id);

    if (!course) {
        return res.status(404).json({
            message: 'Course not found'
        });
    }

    if (course.bookedSeats > 0) {
        return res.status(400).json({
            message: 'Cannot delete a course with existing bookings'
        });
    }

    await course.deleteOne();

    res.json({
        message: 'Course deleted successfully'
    });
};

exports.updateCourseStatus = async (req, res) => {
    const { status } = req.body;

    if (!['draft', 'published', 'unpublished'].includes(status)) {
        return res.status(400).json({
            message: 'Invalid course status'
        });
    }

    const course = await Course.findByIdAndUpdate(
        req.params.id,
        { status },
        { new: true, runValidators: true }
    );

    if (!course) {
        return res.status(404).json({
            message: 'Course not found'
        });
    }

    res.json({
        message: 'Course status updated',
        course
    });
};
