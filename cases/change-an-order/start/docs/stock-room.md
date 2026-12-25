# Rules of the stock room

Everything that touches the stock keeps to these.

1. All or nothing. If something can't be done, throw an error with a `code` and leave the shelf,
   the order and the book as they were.
2. `OUT_OF_STOCK` when there is not enough, `BAD_COUNT` when a count is not a whole number
   above zero, `NO_SUCH_ORDER` when we don't have the order, `ALREADY_SENT` when the parcel is gone.
3. A gift box is counted by what is in it. A box can hold other boxes.
4. The book has one entry for each item whose number on the shelf changed:
   `{ order, item, change, by }`. `change` is what happened to the shelf, `-2` when two were taken.
   `by` is the name of the function. An item whose number stayed the same gets no entry.
5. What was on the shelf in the beginning plus every change in the book is what is there now. We
   check this on the last day of every month.
