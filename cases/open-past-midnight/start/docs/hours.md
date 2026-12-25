# Hours

```js
{
  week: { mon: null, tue: ['17:00', '23:00'], fri: ['17:00', '02:00'] /* ... */ },
  special: { '2026-12-24': null, '2026-12-31': ['18:00', '04:00'] }
}
```

- `null` means we stay closed.
- A closing time that is earlier than the opening time is on the next morning. The whole night
  belongs to the day it started on.
- `special` replaces the usual hours of that one day.
- At closing time we are closed.
- The kitchen stops taking orders half an hour before we close.
