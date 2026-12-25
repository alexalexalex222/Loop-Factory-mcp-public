# Who may open what

- Access to a folder is access to everything in it, however deep, and to nothing else.
- `/` is the whole share.
- People type a folder as `/plans` or as `/plans/`. It is the same folder, and it is saved the
  way they typed it.
- The nearest folder decides. Somebody with `read` on `/plans` and `none` on `/plans/board`
  opens all plans except those of the board.
- When a folder moves, its files move, and so does the access people have to it and to the
  folders in it. Everything else stays where it is.
