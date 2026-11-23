export const copy = {
  brand: 'YALA',
  nav: {
    calendar: 'Calendar',
    stats: 'Stats',
    types: 'Types',
    settings: 'Settings',
  },
  status: {
    online: 'Online',
    offline: "Can't reach the server. Start the API, then refresh.",
  },
  calendar: {
    empty: 'Nothing logged this month.',
    logToday: 'Log today',
    today: 'Today',
    weekdays: [
      { letter: 'M', name: 'Monday' },
      { letter: 'T', name: 'Tuesday' },
      { letter: 'W', name: 'Wednesday' },
      { letter: 'T', name: 'Thursday' },
      { letter: 'F', name: 'Friday' },
      { letter: 'S', name: 'Saturday' },
      { letter: 'S', name: 'Sunday' },
    ],
  },
  sheet: {
    close: 'Close',
    addNote: 'Add a note',
    note: 'Note',
    noteHint: 'Optional. Up to 280 characters.',
  },
  stats: {
    title: 'Stats',
    emptyTitle: 'No stats yet',
    emptyBody: 'Log a day and the counts, streaks, and days since will show up here.',
    action: 'Open the calendar',
  },
  types: {
    title: 'Types',
    emptyTitle: 'No types yet',
    emptyBody: 'Log types you add for a track will show up here.',
    action: 'Open the calendar',
  },
  settings: {
    title: 'Settings',
    theme: 'Theme',
    themeHint: 'Applies straight away on this device.',
    mode: 'Mode',
    light: 'Light',
    dark: 'Dark',
    system: 'System',
  },
} as const
