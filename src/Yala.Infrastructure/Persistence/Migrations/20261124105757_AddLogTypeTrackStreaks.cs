using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Yala.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddLogTypeTrackStreaks : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "TrackStreaks",
                table: "LogTypes",
                type: "INTEGER",
                nullable: false,
                defaultValue: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "TrackStreaks",
                table: "LogTypes");
        }
    }
}
