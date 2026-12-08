using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

using Yala.Domain.Entries;
using Yala.Domain.Tracks;

namespace Yala.Infrastructure.Persistence.Configurations;

public sealed class EntryConfiguration : IEntityTypeConfiguration<Entry>
{
    public void Configure(EntityTypeBuilder<Entry> builder)
    {
        builder.ToTable("Entries");
        builder.HasKey(entry => entry.Id);
        builder.Property(entry => entry.Id).ValueGeneratedNever();
        builder.Property(entry => entry.Date).IsRequired();
        builder.Ignore(entry => entry.Note);
        builder.Property(entry => entry.NoteValue)
            .HasColumnName("Note")
            .HasMaxLength(EntryNote.MaxLength);
        builder.Property(entry => entry.CreatedAt).IsRequired();
        builder.Property(entry => entry.UpdatedAt).IsRequired();
        builder.Property(entry => entry.RangeId);

        builder.HasIndex(entry => entry.LogTypeId);
        builder.HasIndex(entry => new { entry.LogTypeId, entry.Date });
        builder.HasIndex(entry => entry.RangeId);
        builder.HasOne<LogType>()
            .WithMany()
            .HasForeignKey(entry => entry.LogTypeId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
