using Microsoft.Data.Sqlite;

namespace Yala.Infrastructure.Persistence;

public static class YalaDatabase
{
    public const string DefaultRelativePath = "data/yala.db";

    public static string ResolvePath(string? configured)
    {
        string path = string.IsNullOrWhiteSpace(configured) ? DefaultRelativePath : configured.Trim();
        string fullPath = Path.GetFullPath(path);
        string? directory = Path.GetDirectoryName(fullPath);
        if (!string.IsNullOrEmpty(directory))
        {
            Directory.CreateDirectory(directory);
        }

        return fullPath;
    }

    public static string BuildConnectionString(string dataSource)
    {
        return new SqliteConnectionStringBuilder
        {
            DataSource = dataSource,
            Mode = SqliteOpenMode.ReadWriteCreate,
            ForeignKeys = true,
            Cache = SqliteCacheMode.Shared,
        }.ToString();
    }
}
