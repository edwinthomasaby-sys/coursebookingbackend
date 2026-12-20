
const crypto = require('crypto');

const verifyWebhookSignature = (body, signature) => {
    const expected = crypto
        .createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET)
        .update(body)
        .digest('hex');

    const a = Buffer.from(expected);
    const b = Buffer.from(signature || '');

    return a.length === b.length &&
        crypto.timingSafeEqual(a, b);
};

module.exports = { verifyWebhookSignature };
