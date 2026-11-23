using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace Yala.Infrastructure.Persistence;

public sealed class YalaDbContext : DbContext
{
    public YalaDbContext(DbContextOptions<YalaDbContext> options)
        : base(options)
    {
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
