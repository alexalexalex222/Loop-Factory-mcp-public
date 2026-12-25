/** What we send when something breaks: the error, and the request that led to it. */
export function crashReport(error, request) {
  return [
    `Holiday huts stopped: ${error.message}`,
    `The request was ${JSON.stringify(request)}`
  ].join('\n');
}
