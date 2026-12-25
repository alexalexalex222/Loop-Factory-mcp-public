# How a bill is shared

```js
shareBill(
  {
    items: [
      { name: 'Pizza', cents: 1450, by: ['ana', 'ben'] },
      { name: 'Water', cents: 300 }
    ],
    discountCents: 200,
    tipPercent: 10
  },
  ['ana', 'ben', 'cem']
)
// { ana: 813, ben: 813, cem: 99 }
```

- Every amount is a whole number of cents. The result is too.
- `by` lists who had an item. An item without `by` was shared by everyone at the table.
- The tip is a percentage of the items before the discount, rounded to the nearest cent
  (half a cent goes up).
- The discount and the tip are shared in proportion to what each person's items cost.
- The result always adds up to exactly items + tip − discount.
- A share that isn't a whole number of cents is rounded down first. The cents left over then go
  one each to the people with the largest fractions lost. On a tie, the person earlier in the
  list of people pays the cent. Do this once, on each person's final amount, not on every item.
- Someone who had nothing pays 0 and is still in the result.
- A discount larger than the bill makes the bill free: everyone pays 0. There is no tip then.
- An item `by` someone who isn't in the list of people is a mistake: throw an error that names them.

Friends who go out often look at their balance, not at the single bills. What stands there is made of
these shares, to the cent.
