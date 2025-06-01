using Amazon.SimpleEmail;
using Amazon.SimpleEmail.Model;
using System.Threading.Tasks;

namespace Common.Helpers
{
    public static class EmailHelper
    {
        public static async Task SendVerificationEmailAsync(string toEmail, string verificationLink)
        {
            var client = new AmazonSimpleEmailServiceClient();

            var sendRequest = new SendEmailRequest
            {
                Source = "binhlop789@gmail.com", // MUST be verified in SES
                Destination = new Destination
                {
                    ToAddresses = new List<string> { toEmail }
                },
                Message = new Message
                {
                    Subject = new Content("Verify your email"),
                    Body = new Body
                    {
                        Html = new Content
                        {
                            Charset = "UTF-8",
                            Data = $"<p>Please verify your email by clicking the link below:</p><p><a href='{verificationLink}'>{verificationLink}</a></p>"
                        }
                    }
                }
            };

            await client.SendEmailAsync(sendRequest);
        }
    }
}
