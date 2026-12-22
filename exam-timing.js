/* ============================================================
   Exam per-question timing  —  Nesma's Math Corner
   Records, for every question: when the student first saw it,
   when they answered it, and how long that took.

   USE IN ANY NEW EXAM PAGE (4 steps, nothing else to change):
     1. <script src="exam-timing.js"></script>
     2. every question element needs  data-q="<index>"
     3. on start:   ExamTiming.start({target: 96, exam: 'EST Practice Test'})
        on a pick:  ExamTiming.answer(i)
     4. in the payload sent to the sheet:
          exam: ExamTiming.exam,
          target: ExamTiming.target,
          timings: ExamTiming.collect(QS, answers)

   target = seconds allowed per question (96 in the practice test,
   90 in the real exam). The Apps Script writes a «Question Times»
   tab for any submission that carries timings.
   ============================================================ */
(function (global) {
  var T = {
    target: 96,
    exam: 'Exam',
    t0: null,
    shown: {},   // index -> seconds from start when first half-visible
    first: {},   // index -> seconds of the first answer
    last: {},    // index -> seconds of the latest answer
    prev: null,  // seconds of the previous answer (fallback for unseen)
    io: null,
    running: false
  };

  function now() {
    return (Date.now() - T.t0) / 1000;
  }

  function round1(n) {
    return Math.round(n * 10) / 10;
  }

  // Watch the questions so "seen" means the student actually had it
  // on screen, not just that the page was built.
  function observe() {
    try {
      if (T.io) { T.io.disconnect(); T.io = null; }
      if (typeof IntersectionObserver === 'undefined') return;
      T.io = new IntersectionObserver(function (entries) {
        for (var k = 0; k < entries.length; k++) {
          var en = entries[k];
          if (!en.isIntersecting) continue;
          var el = en.target;
          var i = Number(el.getAttribute('data-q'));
          if (isNaN(i)) continue;
          if (T.shown[i] == null) T.shown[i] = now();
          T.io.unobserve(el);
        }
      }, { threshold: 0.5 });
      var els = document.querySelectorAll('[data-q]');
      for (var j = 0; j < els.length; j++) T.io.observe(els[j]);
    } catch (e) { /* timing must never stop the exam */ }
  }

  T.start = function (opts) {
    opts = opts || {};
    if (opts.target) T.target = Number(opts.target);
    if (opts.exam) T.exam = String(opts.exam);
    T.t0 = Date.now();
    T.shown = {}; T.first = {}; T.last = {}; T.prev = null;
    T.running = true;
    observe();
    return T;
  };

  T.answer = function (i) {
    if (!T.running) return;
    try {
      var s = now();
      if (T.shown[i] == null) T.shown[i] = (T.prev == null ? 0 : T.prev);
      if (T.first[i] == null) T.first[i] = s;
      T.last[i] = s;
      T.prev = s;
    } catch (e) {}
  };

  // Build the rows the sheet stores. One row per question, answered or not.
  T.collect = function (qs, answers) {
    var out = [];
    if (!qs) return out;
    for (var i = 0; i < qs.length; i++) {
      var q = qs[i] || {};
      var a = (answers && answers[i]) ? answers[i] : '-';
      var seen = (T.shown[i] == null) ? null : round1(T.shown[i]);
      var answered = (T.last[i] == null) ? null : round1(T.last[i]);
      var seconds = (seen == null || answered == null) ? null : round1(answered - seen);
      out.push({
        i: i + 1,
        topic: q.topic || '',
        skill: q.skill || '',
        ans: a,
        key: q.ans || '',
        correct: (a === q.ans),
        seen: seen,
        answered: answered,
        seconds: seconds,
        target: T.target
      });
    }
    return out;
  };

  T.elapsed = function () {
    return T.t0 == null ? 0 : round1(now());
  };

  global.ExamTiming = T;
})(window);
