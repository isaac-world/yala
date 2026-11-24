import { copy } from '../copy.ts'
import { themes, type Mode } from '../generated/themes.ts'
import { AccountSection } from './AccountSection.tsx'
import { DataSection } from './DataSection.tsx'
import { modeOptions, useAppearance } from '../theme/appearance.ts'

const modeLabels: Record<Mode, string> = {
  light: copy.settings.light,
  dark: copy.settings.dark,
  system: copy.settings.system,
}

export function SettingsPage() {
  const theme = useAppearance((state) => state.theme)
  const mode = useAppearance((state) => state.mode)
  const setTheme = useAppearance((state) => state.setTheme)
  const setMode = useAppearance((state) => state.setMode)

  return (
    <section className="mx-auto flex w-full max-w-[calc(var(--spacing-14)*8)] flex-col gap-8">
      <h1 className="text-h2 text-h-2">{copy.settings.title}</h1>
      <AccountSection />
      <DataSection />
      <ChoiceGroup
        legend={copy.settings.theme}
        hint={copy.settings.themeHint}
        name="theme"
        value={theme}
        options={themes.map((item) => ({ id: item.id, label: item.name }))}
        onChange={setTheme}
      />
      <ChoiceGroup
        legend={copy.settings.mode}
        name="mode"
        value={mode}
        options={modeOptions.map((id) => ({ id, label: modeLabels[id] }))}
        onChange={(value) => setMode(value as Mode)}
      />
    </section>
  )
}

function ChoiceGroup({
  legend,
  hint,
  name,
  value,
  options,
  onChange,
}: {
  legend: string
  hint?: string
  name: string
  value: string
  options: { id: string; label: string }[]
  onChange: (id: string) => void
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-h3 text-h-3">{legend}</legend>
      {hint ? <p className="text-small text-muted">{hint}</p> : null}
      {options.map((option) => (
        <label
          key={option.id}
          className={`flex min-h-touch cursor-pointer items-center gap-3 rounded-md border px-4 text-body has-checked:border-accent ${
            value === option.id ? 'border-accent bg-surface-2' : 'border-line bg-surface-1'
          }`}
        >
          <input
            type="radio"
            name={name}
            value={option.id}
            checked={value === option.id}
            onChange={() => onChange(option.id)}
            className="size-icon accent-accent"
          />
          {option.label}
        </label>
      ))}
    </fieldset>
  )
}
