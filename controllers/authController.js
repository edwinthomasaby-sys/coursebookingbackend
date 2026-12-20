
const User = require('../models/User');
const bcrypt = require('bcryptjs');
const generateToken = require('../utils/generateToken');

exports.register = async (req, res) => {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
        return res.status(400).json({
            message: 'All fields are required'
        });
    }

    if (password.length < 6) {
        return res.status(400).json({
            message: 'Password must contain at least 6 characters'
        });
    }

    const existingUser = await User.findOne({
        email: email.toLowerCase()
    });

    if (existingUser) {
        return res.status(409).json({
            message: 'Email already registered'
        });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await User.create({
        name,
        email,
        password: hashedPassword
    });

    res.status(201).json({
        message: 'Registration successful',
        token: generateToken(user._id),
        user: {
            id: user._id,
            name: user.name,
            email: user.email,
            role: user.role
        }
    });
};

exports.login = async (req, res) => {
    const { email, password } = req.body;

    const user = await User.findOne({
        email: email?.toLowerCase()
    }).select('+password');

    if (!user || !(await bcrypt.compare(password || '', user.password))) {
        return res.status(401).json({
            message: 'Invalid email or password'
        });
    }

    res.json({
        message: 'Login successful',
        token: generateToken(user._id),
        user: {
            id: user._id,
            name: user.name,
            email: user.email,
            role: user.role
        }
    });
};

exports.getProfile = async (req, res) => {
    res.json({
        user: {
            id: req.user._id,
            name: req.user.name,
            email: req.user.email,
            role: req.user.role
        }
    });
};
