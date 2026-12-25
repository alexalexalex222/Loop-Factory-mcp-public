# The settings file

```
; Our radios. Ask Grandad before changing the shed.
station = Radio Nord

[kitchen]
volume = 7      ; the neighbours hear everything above 8
# alarm = 06:30

[shed]
volume = 11
station = Old Songs
```

- A room starts with its name in square brackets. Settings above the first room are for the
  whole house. In the code that is the room `''`.
- A line that starts with `;` or `#` is a comment. A setting switched off that way is off.
- After a value there may be a comment too: at least one space, then `;` or `#`. Without the
  space it belongs to the value, as in `station = Rock#1`.
- If a key is there twice in one room, the last one counts.
- Files come from all sorts of computers. Some have `\r\n` at the end of a line.
