/* Reward sound for the kids' games: applause + a spoken "Bravo!".
   Use it in any game page:  <script src="reward.js"></script>  then call rewardSound(); */
(function () {
  var SRC = 'media/applause.mp3';
  var audio = null;

  function getAudio() {
    if (!audio) {
      audio = new Audio(SRC);
      audio.preload = 'auto';
      audio.volume = 0.9;
    }
    return audio;
  }

  function sayBravo() {
    try {
      if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) return;
      var u = new SpeechSynthesisUtterance('Bravo!');
      u.lang = 'en-US';
      u.rate = 1.0;
      u.pitch = 1.25;
      u.volume = 1;
      setTimeout(function () {
        try { window.speechSynthesis.speak(u); } catch (e) {}
      }, 200);
    } catch (e) {}
  }

  window.rewardSound = function () {
    try {
      var a = getAudio();
      a.currentTime = 0;
      var p = a.play();
      if (p && p.catch) p.catch(function () {});
    } catch (e) {}
    sayBravo();
  };
})();
