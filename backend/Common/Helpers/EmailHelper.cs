using System.Net;
using System.Net.Mail;
using System.Threading.Tasks;

namespace Common.Helpers
{
    public static class EmailHelper
    {
        private static readonly string FromEmail = "binhlop789@gmail.com"; // Thay b?ng Gmail c?a b?n
        private static readonly string AppPassword = "fmdv vxbo xbjt nvqn"; // App Password 16 ký t?


        public static string NormalizeEmail(string email)
        {
            if (string.IsNullOrWhiteSpace(email))
                return email;

            return email.Trim().ToLower();
        }
        public static async Task SendVerificationEmailAsync(string toEmail, string verificationCode)
        {
            var subject = "Your Verification Code";

            var htmlContent = $@"
        <p>Hello,</p>
        <p>Thank you for registering with MicrolearningNote.</p>
        <p><strong>Your verification code is:</strong> 
            <span style='font-size: 22px; font-weight: bold; color: #4F46E5;'>{verificationCode}</span>
        </p>";

            await SendEmailAsync(toEmail, subject, htmlContent);
        }

        public static async Task SendResetPasswordEmailAsync(string toEmail, string newPassword)
        {
            var subject = "Your New Password";

            var htmlContent = $@"
                <p>Hello,</p>
                <p>You have requested a password reset for your MicrolearningNote account.</p>
                <p>Your new temporary password is:</p>
                <p style='font-size: 18px; font-weight: bold; color: #1F2937;'>
                    {newPassword}
                </p>
                <p>Please log in using this password and change it immediately for security purposes.</p>
                <p>If you did not request this reset, please ignore this email or contact support.</p>
                <p style='margin-top: 20px;'>Best regards,<br/>MicrolearningNote Team</p>";

            await SendEmailAsync(toEmail, subject, htmlContent);
        }

        private static async Task SendEmailAsync(string toEmail, string subject, string htmlContent)
        {
            var smtpClient = new SmtpClient("smtp.gmail.com", 587)
            {
                Credentials = new NetworkCredential(FromEmail, AppPassword),
                EnableSsl = true
            };

            var message = new MailMessage(FromEmail, toEmail, subject, htmlContent)
            {
                IsBodyHtml = true
            };

            // Thêm tiêu d? t?t cho spam filter (tùy ch?n)
            message.ReplyToList.Add(new MailAddress(FromEmail));
            message.Headers.Add("X-Mailer", "MicrolearningNote Mailer");

            await smtpClient.SendMailAsync(message);
        }
    }
}
