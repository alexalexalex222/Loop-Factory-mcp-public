# Discount codes

- `SPEND50` takes 10 euros off when the goods come to 50 euros or more.
- `TEN` takes 10 percent off the goods, rounded to the cent.
- One code for each basket. A new one replaces the old one.
- Typing a code that doesn't exist fails with `NO_SUCH_CODE`. Typing one before the goods are worth
  enough fails with `NOT_YET`.
- A code that was accepted stays with the basket. Nobody should have to type it twice because they
  changed their mind about a candle.
- Codes come and go in `src/codes.mjs`. `SUMMER` was taken out last week and is worth nothing now.
- Baskets live in the browser for up to 60 days.
- Delivery is free when there are 40 euros left to pay after the discount.
