/* Reward sound for the kids' games: fireworks + "Bravo!".
   Use in any game page:  <script src="reward.js"></script>  then call rewardSound();
   media/bravo.mp3 is used if it exists; otherwise the device voice says "Bravo!". */
(function () {
  var CLAP = 'media/fireworks.mp3';
  var VOICE = 'media/bravo.mp3';
  var clap = null, voice = null, voiceMissing = false;

  function make(src, vol) {
    var a = new Audio(src);
    a.preload = 'auto';
    a.volume = vol;
    return a;
  }
  function play(a) {
    try {
      a.currentTime = 0;
      var p = a.play();
      if (p && p.catch) p.catch(function () {});
    } catch (e) {}
  }
  function deviceBravo() {
    try {
      if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) return;
      var u = new SpeechSynthesisUtterance('Bravo!');
      u.lang = 'en-US';
      u.rate = 1.0;
      u.pitch = 1.25;
      u.volume = 1;
      window.speechSynthesis.speak(u);
    } catch (e) {}
  }

  window.rewardSound = function () {
    if (!clap) clap = make(CLAP, 0.9);
    play(clap);

    if (!voice && !voiceMissing) {
      voice = make(VOICE, 1);
      voice.addEventListener('error', function () { voiceMissing = true; });
    }

    setTimeout(function () {
      if (voice && !voiceMissing) {
        try {
          voice.currentTime = 0;
          var p = voice.play();
          if (p && p.catch) p.catch(function () { voiceMissing = true; deviceBravo(); });
        } catch (e) { voiceMissing = true; deviceBravo(); }
      } else {
        deviceBravo();
      }
    }, 260);
  };
})();
