# The notes file

- All notes are in one file, `notes.json`: a list of `{ id, hive, text }`.
- The file is the truth. Rosa also corrects notes in it by hand, with a text editor, while the
  app is running. So the app looks in the file for every request and keeps no copy of its own.
- The file is on the drive in the club house. That drive can only read and write whole files,
  there is no renaming, and a file that is read while it is being written comes out half.
- When the app has answered that a note is saved, it is in the file.
- If the disk refuses, the answer is 500 and the file is as it was. The next request may work.
