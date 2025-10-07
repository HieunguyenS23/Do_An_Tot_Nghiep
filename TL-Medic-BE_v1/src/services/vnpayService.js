import crypto from 'crypto';
import querystring from 'qs';
import moment from 'moment';
import db from '../models/index';

// VNPay Configuration
const vnp_TmnCode = "9J8WVA84";
const vnp_HashSecret = "CXVOERDOGSLQV1R0P3KNBGQ1TJBCME1V";
const vnp_Url = "https://sandbox.vnpayment.vn/paymentv2/vpcpay.html";
const vnp_ReturnUrl = process.env.VNPAY_RETURN_URL || "http://localhost:8080/api/vnpay/return";

// Tạo URL thanh toán VNPay
const createPaymentUrl = (req, res) => {
    return new Promise(async (resolve, reject) => {
        try {
            const {
                historyId,
                amount,
                orderInfo,
                patientName,
                patientEmail
            } = req.body;



            console.log("=== VNPay Input Validation ===");
            console.log("Received data:", { historyId, amount, orderInfo, patientName, patientEmail });

            // Validate input
            if (!historyId || amount === null || amount === undefined || !orderInfo) {
                console.error("❌ Missing required parameters:");
                console.error("   - historyId:", historyId, "(valid:", !!historyId, ")");
                console.error("   - amount:", amount, "(valid:", amount !== null && amount !== undefined, ")");
                console.error("   - orderInfo:", orderInfo, "(valid:", !!orderInfo, ")");
                return resolve({
                    errCode: 1,
                    errMessage: "Missing required parameters"
                });
            }

            // Validate amount > 0
            if (amount <= 0) {
                console.error("❌ Invalid amount:", amount, "(must be > 0)");
                return resolve({
                    errCode: 1,
                    errMessage: "Amount must be greater than 0"
                });
            }

            console.log("✅ Input validation passed");

            // Kiểm tra history có tồn tại không
            console.log("🔍 Checking history with ID:", historyId);
            const history = await db.History.findOne({
                where: { id: historyId },
                raw: false
            });

            if (!history) {
                console.error("❌ History not found for ID:", historyId);
                return resolve({
                    errCode: 2,
                    errMessage: "History not found"
                });
            }

            console.log("✅ History found:", {
                id: history.id,
                bookingId: history.bookingId,
                paymentStatus: history.paymentStatus,
                paymentMethod: history.paymentMethod
            });

            // Kiểm tra đã thanh toán chưa
            if (history.paymentStatus === true) {
                console.error("❌ Payment already completed for history ID:", historyId);
                return resolve({
                    errCode: 3,
                    errMessage: "Payment already completed"
                });
            }

            // Tạo các tham số VNPay
            const date = new Date();
            const createDate = moment(date).format('YYYYMMDDHHmmss');
            const expireDate = moment(date).add(15, 'minutes').format('YYYYMMDDHHmmss'); // Hết hạn sau 15 phút
            const orderId = moment(date).format('DDHHmmss');

            const ipAddr = req.headers['x-forwarded-for'] ||
                          req.connection.remoteAddress ||
                          req.socket.remoteAddress ||
                          req.connection.socket.remoteAddress ||
                          req.ip ||
                          '127.0.0.1';

            let vnp_Params = {};
            vnp_Params['vnp_Version'] = '2.1.0';
            vnp_Params['vnp_Command'] = 'pay';
            vnp_Params['vnp_TmnCode'] = vnp_TmnCode;
            vnp_Params['vnp_Locale'] = 'vn';
            vnp_Params['vnp_CurrCode'] = 'VND';
            vnp_Params['vnp_TxnRef'] = `${historyId}_${orderId}`;
            vnp_Params['vnp_OrderInfo'] = orderInfo;
            vnp_Params['vnp_OrderType'] = 'other';
            vnp_Params['vnp_Amount'] = amount * 100; // VNPay yêu cầu amount * 100
            vnp_Params['vnp_ReturnUrl'] = vnp_ReturnUrl;
            vnp_Params['vnp_IpAddr'] = ipAddr;
            vnp_Params['vnp_CreateDate'] = createDate;
            vnp_Params['vnp_ExpireDate'] = expireDate;

            // Sắp xếp tham số theo thứ tự alphabet
            const fieldNames = Object.keys(vnp_Params).sort();

            // Tạo hashData và query theo đúng chuẩn VNPay
            let hashData = '';
            let query = '';

            for (let i = 0; i < fieldNames.length; i++) {
                const fieldName = fieldNames[i];
                const fieldValue = vnp_Params[fieldName];

                if (fieldValue != null && fieldValue !== '') {
                    // Encode theo chuẩn US-ASCII cho VNPay
                    const encodedValue = encodeURIComponent(fieldValue).replace(/%20/g, '+');

                    // HashData: fieldName=encodedValue
                    hashData += fieldName + '=' + encodedValue;
                    // Query: fieldName=encodedValue
                    query += fieldName + '=' + encodedValue;

                    if (i < fieldNames.length - 1) {
                        hashData += '&';
                        query += '&';
                    }
                }
            }

            // Tạo secure hash theo chuẩn VNPay
            const hmac = crypto.createHmac("sha512", vnp_HashSecret);
            const signed = hmac.update(hashData, 'utf8').digest("hex");

            // Thêm hash vào query
            query += '&vnp_SecureHash=' + signed;

            // Tạo URL thanh toán
            const paymentUrl = vnp_Url + '?' + query;

            console.log("=== VNPay URL Creation Debug ===");
            console.log("1. Input data:");
            console.log("   - historyId:", historyId);
            console.log("   - amount:", amount);
            console.log("   - orderInfo:", orderInfo);
            console.log("   - patientName:", patientName);
            console.log("   - patientEmail:", patientEmail);
            console.log("2. VNPay params:", vnp_Params);
            console.log("3. Field names sorted:", fieldNames);
            console.log("4. HashData for signature:", hashData);
            console.log("5. Query string:", query);
            console.log("6. Final payment URL:", paymentUrl);
            console.log("7. URL length:", paymentUrl.length);
            console.log("=== End VNPay Debug ===");

            resolve({
                errCode: 0,
                errMessage: "Create payment URL success",
                data: {
                    paymentUrl: paymentUrl,
                    txnRef: vnp_Params['vnp_TxnRef']
                }
            });

        } catch (error) {
            console.error("=== VNPay Error Debug ===");
            console.error("Error creating VNPay payment URL:");
            console.error("Error message:", error.message);
            console.error("Error stack:", error.stack);
            console.error("Request body:", req.body);
            console.error("=== End VNPay Error Debug ===");

            resolve({
                errCode: -1,
                errMessage: "Error creating VNPay payment URL: " + error.message,
                error: error.message
            });
        }
    });
};

// Xử lý callback từ VNPay
const handleVnpayReturn = (req, res) => {
    return new Promise(async (resolve, reject) => {
        try {
            let vnp_Params = req.query;
            const secureHash = vnp_Params['vnp_SecureHash'];

            // Xóa hash và hash type khỏi params để verify
            delete vnp_Params['vnp_SecureHash'];
            delete vnp_Params['vnp_SecureHashType'];

            // Tạo hashData để verify theo đúng chuẩn VNPay
            const fieldNames = Object.keys(vnp_Params).sort();
            let hashData = '';

            for (let i = 0; i < fieldNames.length; i++) {
                const fieldName = fieldNames[i];
                const fieldValue = vnp_Params[fieldName];

                if (fieldValue != null && fieldValue !== '') {
                    // Encode theo chuẩn US-ASCII cho VNPay (giống như khi tạo URL)
                    const encodedValue = encodeURIComponent(fieldValue).replace(/%20/g, '+');
                    hashData += fieldName + '=' + encodedValue;
                    if (i < fieldNames.length - 1) {
                        hashData += '&';
                    }
                }
            }

            const hmac = crypto.createHmac("sha512", vnp_HashSecret);
            const signed = hmac.update(hashData, 'utf8').digest("hex");

            console.log("VNPay return params:", vnp_Params);
            console.log("Calculated hash:", signed);
            console.log("Received hash:", secureHash);

            // Verify secure hash
            if (secureHash !== signed) {
                return resolve({
                    errCode: 1,
                    errMessage: "Invalid signature",
                    data: { code: '97' }
                });
            }

            // Lấy thông tin từ txnRef
            const txnRef = vnp_Params['vnp_TxnRef'];
            const historyId = txnRef.split('_')[0];
            const responseCode = vnp_Params['vnp_ResponseCode'];

            console.log("Processing payment for historyId:", historyId);
            console.log("VNPay response code:", responseCode);

            // Kiểm tra kết quả thanh toán
            if (responseCode === '00') {
                // Thanh toán thành công - cập nhật database
                const updateResult = await updatePaymentStatus(historyId, {
                    paymentMethod: 'VNPay',
                    paymentStatus: true,
                    vnpayData: vnp_Params
                });

                if (updateResult.errCode === 0) {
                    resolve({
                        errCode: 0,
                        errMessage: "Payment success",
                        data: {
                            code: responseCode,
                            message: "Thanh toán thành công",
                            historyId: historyId
                        }
                    });
                } else {
                    resolve({
                        errCode: 2,
                        errMessage: "Payment success but update database failed",
                        data: { code: responseCode }
                    });
                }
            } else {
                // Thanh toán thất bại
                resolve({
                    errCode: 3,
                    errMessage: "Payment failed",
                    data: {
                        code: responseCode,
                        message: getVnpayMessage(responseCode)
                    }
                });
            }

        } catch (error) {
            console.error("Error handling VNPay return:", error);
            reject(error);
        }
    });
};

// Cập nhật trạng thái thanh toán (sử dụng lại logic cũ)
const updatePaymentStatus = async (historyId, paymentData) => {
    try {
        // Tìm history record
        const history = await db.History.findOne({
            where: { id: historyId },
            raw: false
        });

        if (!history) {
            return {
                errCode: 1,
                errMessage: "History not found"
            };
        }

        // Cập nhật payment status (giống logic cũ)
        history.paymentMethod = paymentData.paymentMethod;
        history.paymentStatus = paymentData.paymentStatus;
        await history.save();

        // Cập nhật booking status (giống logic cũ)
        const booking = await db.Booking.findOne({
            where: { id: history.bookingId },
            raw: false
        });

        if (booking) {
            booking.statusId = "S3"; // Đã hoàn thành
            await booking.save();
        }

        console.log("Payment status updated successfully for historyId:", historyId);

        return {
            errCode: 0,
            errMessage: "Update payment status success"
        };

    } catch (error) {
        console.error("Error updating payment status:", error);
        return {
            errCode: -1,
            errMessage: "Error updating payment status"
        };
    }
};

// Helper functions

const getVnpayMessage = (code) => {
    const messages = {
        '00': 'Giao dịch thành công',
        '07': 'Trừ tiền thành công. Giao dịch bị nghi ngờ (liên quan tới lừa đảo, giao dịch bất thường).',
        '09': 'Giao dịch không thành công do: Thẻ/Tài khoản của khách hàng chưa đăng ký dịch vụ InternetBanking tại ngân hàng.',
        '10': 'Giao dịch không thành công do: Khách hàng xác thực thông tin thẻ/tài khoản không đúng quá 3 lần',
        '11': 'Giao dịch không thành công do: Đã hết hạn chờ thanh toán. Xin quý khách vui lòng thực hiện lại giao dịch.',
        '12': 'Giao dịch không thành công do: Thẻ/Tài khoản của khách hàng bị khóa.',
        '13': 'Giao dịch không thành công do Quý khách nhập sai mật khẩu xác thực giao dịch (OTP).',
        '24': 'Giao dịch không thành công do: Khách hàng hủy giao dịch',
        '51': 'Giao dịch không thành công do: Tài khoản của quý khách không đủ số dư để thực hiện giao dịch.',
        '65': 'Giao dịch không thành công do: Tài khoản của Quý khách đã vượt quá hạn mức giao dịch trong ngày.',
        '75': 'Ngân hàng thanh toán đang bảo trì.',
        '79': 'Giao dịch không thành công do: KH nhập sai mật khẩu thanh toán quá số lần quy định.',
        '99': 'Các lỗi khác (lỗi còn lại, không có trong danh sách mã lỗi đã liệt kê)'
    };
    return messages[code] || 'Lỗi không xác định';
};

export default {
    createPaymentUrl,
    handleVnpayReturn
};
