// `hour` runs from 0 to 23. `degrees` is in Celsius, `gust` is the strongest
// wind in that hour in km/h, and `rain` is how many mm fell in that hour.
export const calmDay = day({ degrees: [11, 12, 15, 18, 17, 13], gust: [8, 10, 14, 20, 15, 9], rain: [0, 0, 0, 1, 0, 0] });
export const wildDay = day({ degrees: [14, 13, 12, 9, 3, 2], gust: [30, 45, 72, 104, 88, 50], rain: [0, 1, 4, 6, 3, 1] });

// Six numbers for each field, one for every 4 hours.
export function day({ degrees, gust, rain }) {
  return Array.from({ length: 24 }, (_, hour) => {
    const part = Math.floor(hour / 4);
    return { hour, degrees: degrees[part], gust: gust[part], rain: rain[part] };
  });
}
