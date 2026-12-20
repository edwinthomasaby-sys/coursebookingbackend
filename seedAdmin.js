
require('dotenv').config()

const mongoose = require('mongoose')
const bcrypt = require('bcryptjs')
const User = require('./models/User')

const createAdmin = async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI)

        const email = 'admin@flumenx.com'

        const existing = await User.findOne({ email })

        if (existing) {
            if (existing.role !== 'admin') {
                existing.role = 'admin'
                await existing.save()
            }
            console.log('Admin account already exists')
            return
        }

        const password = await bcrypt.hash('Admin@123', 10)

        await User.create({
            name: 'Admin',
            email,
            password,
            role: 'admin'
        })

        console.log('Admin account created successfully')
        console.log('Email:', email)
        console.log('Temporary password: Admin@123')
        console.log('Change the password after first login.')
    } catch (error) {
        console.error(error.message)
    } finally {
        await mongoose.disconnect()
    }
}

createAdmin()
