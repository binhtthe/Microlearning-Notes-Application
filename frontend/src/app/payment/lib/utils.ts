// app/payment/lib/utils.ts

export function formatCurrency(amount: number, currency: string = 'USD'): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currency,
  }).format(amount);
}

export function formatDate(dateString: string): string {
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(dateString));
}

export function getRelativeTime(dateString: string): string {
  const now = new Date();
  const date = new Date(dateString);
  const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);

  if (diffInSeconds < 60) {
    return 'Just now';
  } else if (diffInSeconds < 3600) {
    const minutes = Math.floor(diffInSeconds / 60);
    return `${minutes} minute${minutes > 1 ? 's' : ''} ago`;
  } else if (diffInSeconds < 86400) {
    const hours = Math.floor(diffInSeconds / 3600);
    return `${hours} hour${hours > 1 ? 's' : ''} ago`;
  } else {
    const days = Math.floor(diffInSeconds / 86400);
    return `${days} day${days > 1 ? 's' : ''} ago`;
  }
}

export function calculateExpiryDate(completedAt: string, billingCycle: number): Date {
  const completedDate = new Date(completedAt);
  if (billingCycle === 1) {
    // Monthly
    return new Date(completedDate.setMonth(completedDate.getMonth() + 1));
  } else {
    // Yearly
    return new Date(completedDate.setFullYear(completedDate.getFullYear() + 1));
  }
}

export function getDaysUntilExpiry(expiryDate: Date): number {
  const now = new Date();
  const diffInTime = expiryDate.getTime() - now.getTime();
  return Math.ceil(diffInTime / (1000 * 3600 * 24));
}

export function getPaymentStatusColor(status: string): string {
  switch (status.toLowerCase()) {
    case 'completed':
      return 'text-green-600 bg-green-100';
    case 'pending':
      return 'text-yellow-600 bg-yellow-100';
    case 'processing':
      return 'text-blue-600 bg-blue-100';
    case 'failed':
      return 'text-red-600 bg-red-100';
    case 'cancelled':
      return 'text-gray-600 bg-gray-100';
    case 'refunded':
      return 'text-purple-600 bg-purple-100';
    default:
      return 'text-gray-600 bg-gray-100';
  }
}

export function getVNPayResponseMessage(responseCode: string): string {
  const messages: { [key: string]: string } = {
    '00': 'Giao dịch thành công',
    '01': 'Giao dịch đang được xử lý',
    '02': 'Giao dịch thất bại',
    '04': 'Giao dịch không hợp lệ',
    '05': 'Số tiền giao dịch không hợp lệ',
    '06': 'Thông tin khách hàng không hợp lệ',
    '07': 'Giao dịch hết hạn',
    '09': 'Thẻ/Tài khoản chưa đăng ký dịch vụ thanh toán trực tuyến',
    '10': 'Sai mã OTP',
    '11': 'Hết thời gian thanh toán',
    '12': 'Thẻ/Tài khoản bị khóa',
    '13': 'Mã OTP không chính xác',
    '24': 'Giao dịch bị hủy',
    '51': 'Số dư tài khoản không đủ',
    '65': 'Vượt quá hạn mức giao dịch',
    '75': 'Ngân hàng đang bảo trì',
    '79': 'Sai mật khẩu thanh toán'
  };

  return messages[responseCode] || 'Lỗi không xác định';
}