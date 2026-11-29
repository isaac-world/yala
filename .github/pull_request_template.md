## Summary

## UI checklist

- [ ] Screen has one clear hero and at most one primary (filled) action
- [ ] Only semantic tokens used (no raw hex, px, or magic durations in components)
- [ ] Looks right in light and dark; dark uses dark accent values
- [ ] Contrast AA checked; status not shown by color alone
- [ ] Works at 200% font size (no clipping, layout reflows)
- [ ] Touch targets >= 44px on the web (48dp on Android later); icon buttons have labels
- [ ] Loading = skeleton; no white flash; empty state specific + one action; error says what to do
- [ ] Offline / slow network tested
- [ ] Animations <= 500 ms (except rare hero), eased, and disabled with reduce motion
- [ ] Mobile (sheet) and desktop (dialog/sidebar) layouts both checked on web
- [ ] Copy is short, plain, honest; strings are localizable
- [ ] Screenshots (light + dark, phone + desktop) attached to the PR
- [ ] No code/assets copied from GPL or unlicensed sources
