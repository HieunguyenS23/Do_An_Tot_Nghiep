import axios from "../axios";

// Tạo URL thanh toán VNPay
const createVnpayPaymentUrl = (data) => {
    return axios.post("/api/vnpay/create-payment-url", data);
};

// Kiểm tra trạng thái thanh toán
const checkVnpayPaymentStatus = (historyId) => {
    return axios.get(`/api/vnpay/check-payment-status?historyId=${historyId}`);
};

export {
    createVnpayPaymentUrl,
    checkVnpayPaymentStatus
};
