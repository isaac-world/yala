using System;

using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Yala.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddEntryRangeId : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "RangeId",
                table: "Entries",
                type: "TEXT",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_Entries_RangeId",
                table: "Entries",
                column: "RangeId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_Entries_RangeId",
                table: "Entries");

            migrationBuilder.DropColumn(
                name: "RangeId",
                table: "Entries");
        }
    }
}
