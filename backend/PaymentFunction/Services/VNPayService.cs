using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Security.Cryptography;
using System.Text;
using System.Net;
using Common.Requests;
using Common.Responses;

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
            var pay = new VnPayLibrary();

            pay.AddRequestData("vnp_Version", "2.1.0");
            pay.AddRequestData("vnp_Command", "pay");
            pay.AddRequestData("vnp_TmnCode", _tmnCode);
            pay.AddRequestData("vnp_Amount", (request.Amount * 100).ToString()); // VNPay yêu cầu amount * 100
            pay.AddRequestData("vnp_CreateDate", request.CreatedDate.ToString("yyyyMMddHHmmss"));
            pay.AddRequestData("vnp_CurrCode", "VND");
            pay.AddRequestData("vnp_IpAddr", request.IpAddress);
            pay.AddRequestData("vnp_Locale", "vn");
            pay.AddRequestData("vnp_OrderInfo", request.OrderInfo);
            pay.AddRequestData("vnp_OrderType", "other");
            pay.AddRequestData("vnp_ReturnUrl", _returnUrl);
            pay.AddRequestData("vnp_TxnRef", request.TxnRef);

            var paymentUrl = pay.CreateRequestUrl(_baseUrl, _hashSecret);
            return paymentUrl;
        }

        public VnPayPaymentResponse ProcessPaymentReturn(IDictionary<string, string> vnpParams)
        {
            var pay = new VnPayLibrary();

            foreach (var param in vnpParams)
            {
                if (!string.IsNullOrEmpty(param.Key) && param.Key.StartsWith("vnp_"))
                {
                    pay.AddResponseData(param.Key, param.Value);
                }
            }

            var vnpTxnRef = pay.GetResponseData("vnp_TxnRef");
            var vnpTransactionNo = pay.GetResponseData("vnp_TransactionNo");
            var vnpResponseCode = pay.GetResponseData("vnp_ResponseCode");
            var vnpSecureHash = vnpParams.ContainsKey("vnp_SecureHash") ? vnpParams["vnp_SecureHash"] : "";

            bool checkSignature = pay.ValidateSignature(vnpSecureHash, _hashSecret);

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

    public class VnPayLibrary
    {
        private readonly SortedList<string, string> _requestData = new SortedList<string, string>(new VnPayCompare());
        private readonly SortedList<string, string> _responseData = new SortedList<string, string>(new VnPayCompare());

        public void AddRequestData(string key, string value)
        {
            if (!string.IsNullOrEmpty(value))
            {
                _requestData.Add(key, value);
            }
        }

        public void AddResponseData(string key, string value)
        {
            if (!string.IsNullOrEmpty(value))
            {
                _responseData.Add(key, value);
            }
        }

        public string GetResponseData(string key)
        {
            return _responseData.TryGetValue(key, out string retValue) ? retValue : string.Empty;
        }

        public string CreateRequestUrl(string baseUrl, string vnpHashSecret)
        {
            var data = new StringBuilder();
            foreach (var kv in _requestData)
            {
                if (!string.IsNullOrEmpty(kv.Value))
                {
                    data.Append(WebUtility.UrlEncode(kv.Key) + "=" + WebUtility.UrlEncode(kv.Value) + "&");
                }
            }

            string queryString = data.ToString();
            baseUrl += "?" + queryString;
            string signData = queryString;
            if (signData.Length > 0)
            {
                signData = signData.Remove(data.Length - 1, 1);
            }

            string vnpSecureHash = HmacSHA512(vnpHashSecret, signData);
            baseUrl += "vnp_SecureHash=" + vnpSecureHash;

            return baseUrl;
        }

        public bool ValidateSignature(string inputHash, string secretKey)
        {
            string rspRaw = GetResponseData();
            string myChecksum = HmacSHA512(secretKey, rspRaw);
            return myChecksum.Equals(inputHash, StringComparison.InvariantCultureIgnoreCase);
        }

        private string GetResponseData()
        {
            var data = new StringBuilder();
            if (_responseData.ContainsKey("vnp_SecureHashType"))
            {
                _responseData.Remove("vnp_SecureHashType");
            }

            if (_responseData.ContainsKey("vnp_SecureHash"))
            {
                _responseData.Remove("vnp_SecureHash");
            }

            foreach (var kv in _responseData)
            {
                if (!string.IsNullOrEmpty(kv.Value))
                {
                    data.Append(WebUtility.UrlEncode(kv.Key) + "=" + WebUtility.UrlEncode(kv.Value) + "&");
                }
            }

            if (data.Length > 0)
            {
                data.Remove(data.Length - 1, 1);
            }

            return data.ToString();
        }

        private static string HmacSHA512(string key, string inputData)
        {
            var hash = new StringBuilder();
            byte[] keyBytes = Encoding.UTF8.GetBytes(key);
            byte[] inputBytes = Encoding.UTF8.GetBytes(inputData);
            using (var hmac = new HMACSHA512(keyBytes))
            {
                byte[] hashValue = hmac.ComputeHash(inputBytes);
                foreach (var theByte in hashValue)
                {
                    hash.Append(theByte.ToString("x2"));
                }
            }

            return hash.ToString();
        }
    }

    public class VnPayCompare : IComparer<string>
    {
        public int Compare(string x, string y)
        {
            if (x == y) return 0;
            if (x == null) return -1;
            if (y == null) return 1;
            var vnpCompare = CompareInfo.GetCompareInfo("en-US");
            return vnpCompare.Compare(x, y, CompareOptions.Ordinal);
        }
    }
}