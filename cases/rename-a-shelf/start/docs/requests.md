# Rules for every request

1. First look at who is asking. Nobody signed in is 401. Signed in but not allowed is 403.
   Changing shelves and books is for people whose `role` is `keeper`.
2. Something that does not exist is 404.
3. A shelf name is text of 1 to 40 characters. Spaces at the ends are cut off before it is
   looked at or saved. Anything else is 422.
4. Two shelves never have the same name, and `travel` is the same name as `Travel`. That is 409.
5. A request that is refused changes nothing.
6. After a change call `store.changed(who, what)`. It writes the history, and it moves the
   revision on. The app keeps showing its old copy until the revision moves.
7. The answer to a change is the thing itself, the way it is now. 201 for something new, 200
   for something changed.
