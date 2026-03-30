## [ERR-20260331-001] wrong-book build break after dialog change

**Logged**: 2026-03-31T01:58:00+08:00
**Priority**: high
**Status**: resolved
**Area**: frontend

### Summary
A UI change for the wrong-book resume dialog was committed before full build verification, leaving existing/introduced TypeScript prop mismatches in `WrongBookPage.tsx`.

### Error
- `setItems(data || [])` used a response object instead of `data.items`
- `MemoryMode` was called with wrong props (`initialQuestions` instead of `items`, missing `filterType` and `onRefresh`)
- `FilterTabs` callback type did not match `setFilterType`

### Context
The user reported that `npm run build` failed after the change had already been committed and pushed.

### Suggested Fix
Always run a full production build before claiming a frontend fix is done, especially after touching typed component props.

### Metadata
- Reproducible: yes
- Related Files: frontend/features/wrong-book/components/WrongBookPage.tsx
- See Also: none

### Resolution
- **Resolved**: 2026-03-31T01:58:00+08:00
- **Notes**: Fixed prop wiring and callback typing, then confirmed `npm run build` exits 0.

---
