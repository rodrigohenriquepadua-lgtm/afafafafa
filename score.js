(function () {
  const FPS = 30, FORMAT = '9:16', STYLE = 'paper', DURATION = 30;
  const markers = { harp: 4.0, courage: 14.0, crown: 24.0 };
  const subtitles = [
    { t: 0.6, end: 5.2, text: 'Davi era um jovem pastor.' },
    { t: 5.3, end: 10.8, text: 'Enquanto cuidava das ovelhas, tocava sua harpa.' },
    { t: 10.9, end: 17.8, text: 'Sua coragem vinha da fé e da confiança em Deus.' },
    { t: 17.9, end: 24.2, text: 'Ele foi escolhido para uma missão muito maior.' },
    { t: 24.3, end: 29.2, text: 'Um dia, Davi se tornaria rei.' }
  ];
  const SCORE = { FPS, FORMAT, STYLE, DURATION, markers, subtitles };
  if (typeof module !== 'undefined') module.exports = SCORE;
  else globalThis.SCORE = SCORE;
})();