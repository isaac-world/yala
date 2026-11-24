using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

using Yala.Domain.Sessions;
using Yala.Domain.Tracks;
using Yala.Domain.Users;

namespace Yala.Infrastructure.Persistence.Configurations;

public sealed class UserConfiguration : IEntityTypeConfiguration<User>
{
    public void Configure(EntityTypeBuilder<User> builder)
    {
        builder.ToTable("Users");
        builder.HasKey(user => user.Id);
        builder.Property(user => user.Id).ValueGeneratedNever();
        builder.Ignore(user => user.Email);
        builder.Property(user => user.EmailValue)
            .HasColumnName("Email")
            .HasMaxLength(EmailAddress.MaxLength)
            .IsRequired();
        builder.HasIndex(user => user.EmailValue).IsUnique();
        builder.Property(user => user.PasswordHash).HasMaxLength(512).IsRequired();
        builder.Property(user => user.CreatedAt).IsRequired();
    }
}

public sealed class TrackConfiguration : IEntityTypeConfiguration<Track>
{
    public void Configure(EntityTypeBuilder<Track> builder)
    {
        builder.ToTable("Tracks");
        builder.HasKey(track => track.Id);
        builder.Property(track => track.Id).ValueGeneratedNever();
        builder.Property(track => track.Name).HasMaxLength(100).IsRequired();
        builder.Property(track => track.Position).IsRequired();
        builder.Property(track => track.IsDefault).IsRequired();
        builder.HasIndex(track => track.UserId)
            .IsUnique()
            .HasFilter("\"IsDefault\" = 1")
            .HasDatabaseName("IX_Tracks_OneDefaultPerUser");
        builder.HasOne<User>()
            .WithMany()
            .HasForeignKey(track => track.UserId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

public sealed class LogTypeConfiguration : IEntityTypeConfiguration<LogType>
{
    public void Configure(EntityTypeBuilder<LogType> builder)
    {
        builder.ToTable("LogTypes");
        builder.HasKey(logType => logType.Id);
        builder.Property(logType => logType.Id).ValueGeneratedNever();
        builder.Property(logType => logType.Name).HasMaxLength(LogType.MaxNameLength).IsRequired();
        builder.Property(logType => logType.ColorKey)
            .HasColumnName("Color")
            .HasMaxLength(LogTypeColor.MaxLength)
            .IsRequired();
        builder.Ignore(logType => logType.Color);
        builder.Ignore(logType => logType.Icon);
        builder.Property(logType => logType.IconKind)
            .HasConversion(
                kind => kind == IconKind.Emoji ? "emoji" : kind == IconKind.Text ? "text" : "none",
                value => value == "emoji" ? IconKind.Emoji : value == "text" ? IconKind.Text : IconKind.None)
            .HasMaxLength(16)
            .IsRequired();
        builder.Property(logType => logType.IconValue).HasMaxLength(LogTypeIcon.MaxValueLength);
        builder.Property(logType => logType.Position).IsRequired();
        builder.HasOne<Track>()
            .WithMany()
            .HasForeignKey(logType => logType.TrackId)
            .OnDelete(DeleteBehavior.Cascade);

        // Epic #4 adds Entry and a cascade from LogType to its entries. There is no Entry table yet.
    }
}

public sealed class RefreshTokenConfiguration : IEntityTypeConfiguration<RefreshToken>
{
    public void Configure(EntityTypeBuilder<RefreshToken> builder)
    {
        builder.ToTable("RefreshTokens");
        builder.HasKey(token => token.Id);
        builder.Property(token => token.Id).ValueGeneratedNever();
        builder.Property(token => token.TokenHash).HasMaxLength(64).IsRequired();
        builder.HasIndex(token => token.TokenHash).IsUnique();
        builder.Property(token => token.ExpiresAt).IsRequired();
        builder.HasOne<User>()
            .WithMany()
            .HasForeignKey(token => token.UserId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

public sealed class PasswordResetTokenConfiguration : IEntityTypeConfiguration<PasswordResetToken>
{
    public void Configure(EntityTypeBuilder<PasswordResetToken> builder)
    {
        builder.ToTable("PasswordResetTokens");
        builder.HasKey(token => token.Id);
        builder.Property(token => token.Id).ValueGeneratedNever();
        builder.Property(token => token.TokenHash).HasMaxLength(64).IsRequired();
        builder.HasIndex(token => token.TokenHash).IsUnique();
        builder.Property(token => token.ExpiresAt).IsRequired();
        builder.HasOne<User>()
            .WithMany()
            .HasForeignKey(token => token.UserId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
