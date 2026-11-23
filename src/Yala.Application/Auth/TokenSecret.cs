using System.Security.Cryptography;
using System.Text;

namespace Yala.Application.Auth;

public static class TokenSecret
{
    public const int ByteLength = 32;

    public static string Create()
    {
        byte[] bytes = RandomNumberGenerator.GetBytes(ByteLength);
        return Base64UrlEncode(bytes);
    }

    public static string Hash(string secret)
    {
        ArgumentException.ThrowIfNullOrEmpty(secret);
        byte[] hash = SHA256.HashData(Encoding.UTF8.GetBytes(secret));
        return Convert.ToHexString(hash);
    }

    private static string Base64UrlEncode(byte[] bytes)
    {
        return Convert.ToBase64String(bytes).TrimEnd('=').Replace('+', '-').Replace('/', '_');
    }
}
