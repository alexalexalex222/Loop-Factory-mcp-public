# How we work here

- Every change comes with a test.
- No packages from outside. The computer in the shop has no internet.
- Finance never sees our code, only the files, and one import reads all of them. If a file turns
  out to be written wrong, look at the others that are made here and put them right in the same
  change. Finance should not have to report the same mistake twice.
- Column names and their order stay the way they are. The import goes by them.
