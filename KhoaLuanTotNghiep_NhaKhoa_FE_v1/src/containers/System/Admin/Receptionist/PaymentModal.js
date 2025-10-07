import React, { Component } from "react";
import { Modal, ModalHeader, ModalBody, ModalFooter, Button } from "reactstrap";
import { createVnpayPaymentUrl } from "../../../../services/vnpayService";
import { toast } from "react-toastify";

class PaymentModal extends Component {
  constructor(props) {
    super(props);
    this.state = {
      paymentMethod: "",
      isProcessing: false,
    };
  }

  handleChange = (event) => {
    this.setState({ paymentMethod: event.target.value });
  };

  handleConfirm = async () => {
    const { paymentMethod } = this.state;
    const { selectedHistory } = this.props;

    if (!paymentMethod) {
      toast.error("Vui lòng chọn hình thức thanh toán!");
      return;
    }

    // Nếu chọn VNPay, xử lý riêng
    if (paymentMethod === "VNPay") {
      await this.handleVnpayPayment();
    } else {
      // Các phương thức khác (giữ nguyên logic cũ)
      this.props.onConfirm(paymentMethod);
    }
  };

  handleVnpayPayment = async () => {
    const { selectedHistory } = this.props;



    if (!selectedHistory) {
      toast.error("Không tìm thấy thông tin hóa đơn!");
      return;
    }

    this.setState({ isProcessing: true });

    try {
      const paymentData = {
        historyId: selectedHistory.id || null,
        amount: selectedHistory.totalFee || 0,
        orderInfo: `Thanh toán hóa đơn #${selectedHistory.id || 'N/A'} - ${selectedHistory.patientData?.firstName || 'N/A'} ${selectedHistory.patientData?.lastName || 'N/A'}`,
        patientName: `${selectedHistory.patientData?.firstName || 'N/A'} ${selectedHistory.patientData?.lastName || 'N/A'}`,
        patientEmail: selectedHistory.patientData?.email || 'N/A'
      };

      console.log("Creating VNPay payment URL with data:", paymentData);

      const response = await createVnpayPaymentUrl(paymentData);

      console.log("=== Frontend VNPay Response Debug ===");
      console.log("Full response:", response);
      console.log("Response data:", response?.data);
      console.log("Response errCode:", response?.data?.errCode);
      console.log("Response errMessage:", response?.data?.errMessage);
      console.log("Response data.data:", response?.data?.data);
      console.log("Response data keys:", Object.keys(response?.data || {}));
      console.log("Payment URL from data.data:", response?.data?.data?.paymentUrl);
      console.log("Payment URL from data:", response?.data?.paymentUrl);
      console.log("=== End Frontend Debug ===");

      // Kiểm tra response và lấy paymentUrl
      let paymentUrl = null;

      console.log("🔍 Checking response.data.errCode:", response?.data?.errCode);
      console.log("🔍 Type of errCode:", typeof response?.data?.errCode);

      if (response && response.data) {
        // Thử lấy paymentUrl từ nhiều vị trí có thể (không phụ thuộc vào errCode)
        paymentUrl = response.data.data?.paymentUrl ||
                    response.data.paymentUrl ||
                    response.data.data?.data?.paymentUrl;

        console.log("🔍 PaymentUrl found:", paymentUrl);

        // Kiểm tra errCode sau khi đã có paymentUrl
        if (response.data.errCode !== 0 && response.data.errCode !== "0") {
          console.warn("⚠️ Warning: errCode is not 0, but paymentUrl exists:", response.data.errCode);
        }
      }

      console.log("🔍 Final paymentUrl extracted:", paymentUrl);

      if (paymentUrl) {
        console.log("🚀 Redirecting to VNPay URL:", paymentUrl);

        // Thông báo trước khi redirect
        toast.success("Đang chuyển hướng đến VNPay...");

        // Thông báo cho parent component trước
        if (this.props.onVnpayRedirect) {
          this.props.onVnpayRedirect(selectedHistory.id);
        }

        // Đóng modal trước
        this.props.toggle();

        // Delay nhỏ để đảm bảo UI update xong rồi mới redirect
        setTimeout(() => {
          console.log("🚀 Executing redirect to:", paymentUrl);

          // Thử redirect đơn giản trước
          try {
            console.log("Attempting window.location.href redirect...");
            window.location.href = paymentUrl;
          } catch (error) {
            console.error("Primary redirect failed:", error);

            try {
              // Backup 1: window.location.assign
              console.log("Attempting window.location.assign...");
              window.location.assign(paymentUrl);
            } catch (error2) {
              console.error("Assign redirect failed:", error2);

              // Backup 2: window.open trong cùng tab
              console.log("Attempting window.open...");
              window.open(paymentUrl, '_self');
            }
          }
        }, 200);

      } else {
        console.error("❌ No payment URL found in response");
        console.error("❌ Full response:", response);
        toast.error(response?.data?.errMessage || "Không thể tạo liên kết thanh toán VNPay!");
      }

    } catch (error) {
      console.error("Error creating VNPay payment:", error);
      toast.error("Có lỗi xảy ra khi tạo liên kết thanh toán!");
    } finally {
      this.setState({ isProcessing: false });
    }
  };

  render() {
    const { isOpen, toggle } = this.props;
    const { isProcessing } = this.state;

    return (
      <Modal isOpen={isOpen} toggle={toggle}>
        <ModalHeader toggle={toggle}>Chọn hình thức thanh toán</ModalHeader>
        <ModalBody>
          <div>
            <label>
              <input
                type="radio"
                name="paymentMethod"
                value="Tiền mặt"
                onChange={this.handleChange}
              />
              Tiền mặt
            </label>
          </div>
          <div>
            <label>
              <input
                type="radio"
                name="paymentMethod"
                value="Chuyển khoản"
                onChange={this.handleChange}
              />
              Chuyển khoản
            </label>
          </div>
          <div>
            <label>
              <input
                type="radio"
                name="paymentMethod"
                value="VNPay"
                onChange={this.handleChange}
              />
              💳 Thanh toán VNPay (ATM/Visa/MasterCard)
            </label>
          </div>
        </ModalBody>
        <ModalFooter>
          <Button
            color="primary"
            onClick={this.handleConfirm}
            disabled={isProcessing}
          >
            {isProcessing ? "Đang xử lý..." : "Xác nhận"}
          </Button>
          <Button color="secondary" onClick={toggle} disabled={isProcessing}>
            Hủy
          </Button>
        </ModalFooter>
      </Modal>
    );
  }
}

export default PaymentModal;
