export const SUBJECT = '{{name}}, your swimming news';

export const GREETING = 'Hello {{name}}, you swim in lane {{lane}}.';

export const TEXT = `{{greeting}}

{{news}}

See you in the water, {{nickname}}!
`;

export const HTML = `<!doctype html>
<body>
<p class="hello">{{greeting}}</p>
<div class="news">{{news}}</div>
<img src="https://swim.example/badge.png" alt="{{nickname}}">
<p class="bye">See you in the water, <b>{{nickname}}</b>!</p>
</body>
`;
