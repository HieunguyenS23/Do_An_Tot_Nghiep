import vnpayService from '../services/vnpayService';

// Tạo URL thanh toán VNPay
const createPaymentUrl = async (req, res) => {
    try {
        console.log("=== VNPay Controller Debug ===");
        console.log("📥 Received request to create VNPay payment URL");
        console.log("Request method:", req.method);
        console.log("Request URL:", req.url);
        console.log("Request headers:", req.headers);
        console.log("Request body:", req.body);
        console.log("Request params:", req.params);
        console.log("Request query:", req.query);

        console.log("🔄 Calling VNPay service...");
        const result = await vnpayService.createPaymentUrl(req, res);

        console.log("✅ VNPay service result:", result);
        console.log("=== End VNPay Controller Debug ===");

        return res.status(200).json(result);
    } catch (error) {
        console.error("=== VNPay Controller Error ===");
        console.error("❌ Error in createPaymentUrl controller:");
        console.error("Error message:", error.message);
        console.error("Error stack:", error.stack);
        console.error("Request body:", req.body);
        console.error("=== End VNPay Controller Error ===");

        return res.status(500).json({
            errCode: -1,
            errMessage: "Error from server",
            error: error.message
        });
    }
};

// Xử lý callback từ VNPay
const handleVnpayReturn = async (req, res) => {
    try {
        console.log("VNPay return callback:", req.query);

        const result = await vnpayService.handleVnpayReturn(req, res);

        // Redirect về frontend với kết quả
        const { errCode, data } = result;

        if (errCode === 0) {
            // Thanh toán thành công
            const redirectUrl = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/payment-result?status=success&historyId=${data.historyId}&message=${encodeURIComponent(data.message)}`;
            return res.redirect(redirectUrl);
        } else {
            // Thanh toán thất bại
            const redirectUrl = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/payment-result?status=failed&code=${data.code}&message=${encodeURIComponent(data.message || result.errMessage)}`;
            return res.redirect(redirectUrl);
        }

    } catch (error) {
        console.error("Error in handleVnpayReturn controller:", error);

        // Redirect về frontend với lỗi
        const redirectUrl = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/payment-result?status=error&message=${encodeURIComponent('Có lỗi xảy ra trong quá trình xử lý thanh toán')}`;
        return res.redirect(redirectUrl);
    }
};

// API để kiểm tra trạng thái thanh toán
const checkPaymentStatus = async (req, res) => {
    try {
        const { historyId } = req.query;

        if (!historyId) {
            return res.status(400).json({
                errCode: 1,
                errMessage: "Missing historyId parameter"
            });
        }

        // Import db ở đây để tránh circular dependency
        const db = require('../models/index');

        const history = await db.History.findOne({
            where: { id: historyId },
            attributes: ['id', 'paymentStatus', 'paymentMethod', 'totalFee'],
            raw: true
        });

        if (!history) {
            return res.status(404).json({
                errCode: 2,
                errMessage: "History not found"
            });
        }

        return res.status(200).json({
            errCode: 0,
            errMessage: "Get payment status success",
            data: {
                historyId: history.id,
                paymentStatus: history.paymentStatus,
                paymentMethod: history.paymentMethod,
                totalFee: history.totalFee
            }
        });

    } catch (error) {
        console.error("Error in checkPaymentStatus controller:", error);
        return res.status(500).json({
            errCode: -1,
            errMessage: "Error from server",
            error: error.message
        });
    }
};

export default {
    createPaymentUrl,
    handleVnpayReturn,
    checkPaymentStatus
};
