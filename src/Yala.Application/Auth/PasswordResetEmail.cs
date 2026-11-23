namespace Yala.Application.Auth;

public static class PasswordResetEmail
{
    public static EmailMessage Create(string to, string link)
    {
        string text = string.Join(
            Environment.NewLine,
            "You asked to reset your Yala password.",
            string.Empty,
            "Open this link to choose a new password:",
            link,
            string.Empty,
            "The link expires in 1 hour and can only be used once.",
            string.Empty,
            "If you did not ask for this, you can ignore this email.");
        return new EmailMessage(to, "Reset your Yala password", text);
    }

    public static string BuildLink(string publicUrl, string token)
    {
        string baseUrl = publicUrl.Trim().TrimEnd('/');
        return $"{baseUrl}/reset-password?token={Uri.EscapeDataString(token)}";
    }
}
