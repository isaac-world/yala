namespace Yala.Infrastructure.Auth;

public sealed record JwtOptions(string SigningKey, bool UsingDevelopmentSigningKey);
