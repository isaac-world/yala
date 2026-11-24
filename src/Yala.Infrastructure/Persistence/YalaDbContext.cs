using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

using Yala.Domain.Entries;
using Yala.Domain.Sessions;
using Yala.Domain.Tracks;
using Yala.Domain.Users;

namespace Yala.Infrastructure.Persistence;

public sealed class YalaDbContext : DbContext
{
    public YalaDbContext(DbContextOptions<YalaDbContext> options)
        : base(options)
    {
    }

    public DbSet<User> Users => Set<User>();

    public DbSet<Track> Tracks => Set<Track>();

    public DbSet<LogType> LogTypes => Set<LogType>();

    public DbSet<Entry> Entries => Set<Entry>();

    public DbSet<RefreshToken> RefreshTokens => Set<RefreshToken>();

    public DbSet<PasswordResetToken> PasswordResetTokens => Set<PasswordResetToken>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(YalaDbContext).Assembly);
    }
}

public sealed class YalaDbContextFactory : IDesignTimeDbContextFactory<YalaDbContext>
{
    public YalaDbContext CreateDbContext(string[] args)
    {
        string path = YalaDatabase.ResolvePath(Environment.GetEnvironmentVariable("YALA_DB_PATH"));
        DbContextOptions<YalaDbContext> options = new DbContextOptionsBuilder<YalaDbContext>()
            .UseSqlite(YalaDatabase.BuildConnectionString(path))
            .Options;
        return new YalaDbContext(options);
    }
}
