# What the app remembers

- An answer is remembered for 60 seconds, so that a page that is opened again and again does
  not go to the database every time.
- Opening hours are the same for everybody and are asked for more than all the rest together.
  One look in the database per minute is enough, however many people ask.
- After a change nobody may see an old answer. `cache.forget('/visits')` forgets every
  answer whose key starts with `/visits`, so `/visits?day=mon` goes too.
