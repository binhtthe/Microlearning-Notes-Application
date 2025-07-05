using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Security.Cryptography;
using System.Text;
using System.Net;
using Common.Requests;
using Common.Responses;
using PaymentFunction.Services; 


namespace PaymentFunction.Services
{
    public class VNPayService
    {
        private readonly string _tmnCode;
        private readonly string _hashSecret;
        private readonly string _baseUrl;
        private readonly string _returnUrl;

        public VNPayService(string tmnCode, string hashSecret, string baseUrl, string returnUrl)
        {
            _tmnCode = tmnCode;
            _hashSecret = hashSecret;
            _baseUrl = baseUrl;
            _returnUrl = returnUrl;
        }

        public string CreatePaymentUrl(VnPayPaymentRequest request)
        {
            var tick = DateTime.Now.Ticks.ToString();
            var amountInCents = Convert.ToInt64(request.Amount * 100);
            Console.WriteLine($"🔍 VNPay Parameters:");
            Console.WriteLine($"  TMN Code: {_tmnCode}");
            Console.WriteLine($"  Return URL: {_returnUrl}");
            Console.WriteLine($"  Amount: {request.Amount} -> {(request.Amount * 100)}");
            Console.WriteLine($"  TxnRef: {request.TxnRef}");
            var pay = new VnPayLibrary();

            pay.AddRequestData("vnp_Version", "2.1.0");
            pay.AddRequestData("vnp_Command", "pay");
            pay.AddRequestData("vnp_TmnCode", _tmnCode);
            pay.AddRequestData("vnp_Amount", amountInCents.ToString()); // VNPay yêu cầu amount * 100
            pay.AddRequestData("vnp_CreateDate", request.CreatedDate.ToString("yyyyMMddHHmmss"));
            pay.AddRequestData("vnp_CurrCode", "VND");
            pay.AddRequestData("vnp_IpAddr", request.IpAddress);
            pay.AddRequestData("vnp_Locale", "vn");
            pay.AddRequestData("vnp_OrderInfo", request.OrderInfo);
            pay.AddRequestData("vnp_OrderType", "other");
            pay.AddRequestData("vnp_ReturnUrl", _returnUrl);
            pay.AddRequestData("vnp_TxnRef", request.TxnRef);

            var paymentUrl = pay.CreateRequestUrl(_baseUrl, _hashSecret);
            Console.WriteLine($"🚀 FULL Payment URL: {paymentUrl}");
            return paymentUrl;
        }

        public VnPayPaymentResponse ProcessPaymentReturn(IDictionary<string, string> vnpParams)
        {
            Console.WriteLine("🔍 VNPay Params:");
            foreach (var p in vnpParams)
            {
                Console.WriteLine($"  {p.Key}: {p.Value}");
            }

            var pay = new VnPayLibrary();

            foreach (var param in vnpParams)
            {

                if (!string.IsNullOrEmpty(param.Key) && param.Key.StartsWith("vnp_"))
                {
                    pay.AddResponseData(param.Key, param.Value);
                }

            }
            Console.WriteLine("✅ Keys stored in pay:");
            foreach (var key in pay.GetAllKeys())
            {
                Console.WriteLine($" - {key}");
            }

            var vnpTxnRef = pay.GetResponseData("vnp_TxnRef") ?? "";
            Console.WriteLine($"👉 After GetResponseData: vnp_TxnRef = '{vnpTxnRef}'");
            var vnpTransactionNo = pay.GetResponseData("vnp_TransactionNo");
            var vnpResponseCode = pay.GetResponseData("vnp_ResponseCode");
            var vnpSecureHash = vnpParams.ContainsKey("vnp_SecureHash") ? vnpParams["vnp_SecureHash"] : "";

            bool checkSignature = pay.ValidateSignature(vnpSecureHash, _hashSecret);
            Console.WriteLine("📦 Dump _responseData Keys:");
            foreach (var key in pay.GetAllKeys()) // tạo thêm hàm này nếu cần
            {
                Console.WriteLine($" - {key}");
            }

            return new VnPayPaymentResponse
            {
                Success = checkSignature && vnpResponseCode == "00",
                VnpTxnRef = vnpTxnRef,
                VnpTransactionNo = vnpTransactionNo,
                VnpResponseCode = vnpResponseCode,
                IsValidSignature = checkSignature,
                Message = GetResponseMessage(vnpResponseCode)
            };

        }

        private string GetResponseMessage(string responseCode)
        {
            return responseCode switch
            {
                "00" => "Giao dịch thành công",
                "01" => "Giao dịch đang được xử lý",
                "02" => "Giao dịch thất bại",
                "04" => "Giao dịch không hợp lệ",
                "05" => "Số tiền giao dịch không hợp lệ",
                "06" => "Thông tin khách hàng không hợp lệ",
                "07" => "Giao dịch hết hạn",
                "09" => "Thẻ/Tài khoản chưa đăng ký dịch vụ thanh toán trực tuyến",
                "10" => "Sai mã OTP",
                "11" => "Hết thời gian thanh toán",
                "12" => "Thẻ/Tài khoản bị khóa",
                "13" => "Mã OTP không chính xác",
                "24" => "Giao dịch bị hủy",
                "51" => "Số dư tài khoản không đủ",
                "65" => "Vượt quá hạn mức giao dịch",
                "75" => "Ngân hàng đang bảo trì",
                "79" => "Sai mật khẩu thanh toán",
                _ => "Lỗi không xác định"
            };
        }
    }

    

}