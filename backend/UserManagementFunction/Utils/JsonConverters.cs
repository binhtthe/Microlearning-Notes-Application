using System;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace UserManagementFunction.Utils
{
    public class DateOnlyJsonConverter : JsonConverter<DateOnly>
    {
        public override DateOnly Read(ref Utf8JsonReader reader, Type typeToConvert, JsonSerializerOptions options)
        {
            if (reader.TokenType == JsonTokenType.String)
            {
                var dateString = reader.GetString();
                if (DateOnly.TryParse(dateString, out var date))
                {
                    return date;
                }
            }
            return DateOnly.FromDateTime(DateTime.UtcNow);
        }

        public override void Write(Utf8JsonWriter writer, DateOnly value, JsonSerializerOptions options)
        {
            writer.WriteStringValue(value.ToString("yyyy-MM-dd"));
        }
    }
} 