/* English UI layer for Nesma's Math Corner.
   Loaded at the end of index.html. Translates the interface to English
   without changing any app logic. Names, titles and questions stay as written. */
(function(){
  var D = {
  "رياضيات": "Math",
  "ساينس": "Science",
  "الجبر والتحليل": "Algebra and Factorization",
  "جاوب وبعدها اضغط تسليم": "Answer, then press Submit",
  "جاوب وبعدها اضغط تسليم. الوقت بيعدي.": "Answer, then press Submit. The timer is running.",
  "لسه": "Not started",
  "حليت": "Solved",
  "متأخر": "Late",
  "سلّمت": "Submitted",
  "خلصت": "Done",
  "عام": "General",
  "الامتحان اللي جاي مش امتحان جديد عليك — ده امتحان على الحاجات اللي غلطت فيها بس، عشان تثبّتها. قبل الامتحان في شرح قصير لكل حتة.": "The next exam is not new material. It covers only what you got wrong, so it sticks. Before it, a short explanation for each part.",
  "شرح قصير للحتة اللي غلطت فيها. اقراه قبل الامتحان التاني.": "A short explanation of the part you got wrong. Read it before the next exam.",
  "راجع الفكرة الأساسية للمهارة دي قبل ما تحل": "Review the core idea of this skill before you solve again.",
  "وقت الحل": "Time taken",
  "أولى ثانوي بكالوريا": "Sec 1 — Baccalaureate",
  "اكتب اسمك زي ما سجلت": "Type your name as you registered",
  "4 أرقام": "4 digits",
"مس نسمة · ماث": "Nesma's Math",
"مس نسمة": "Ms Nesma",
"أهلاً": "Welcome",
"اسمك": "Your name",
"كلمة السر": "Password",
"الكود": "Code",
"الصف": "Grade",
"المسار": "Track",
"دخول": "Log in",
"خروج": "Log out",
"رجوع": "Back",
"رجوع للدخول": "Back to login",
"رجوع لواجباتي": "Back to my homework",
"رجوع للمراجعات": "Back to revisions",
"ابعت": "Send",
"نشر": "Publish",
"افتح": "Open",
"جرب تاني": "Try again",
"حل تاني": "Try again",
"ادخل ببياناتك": "Log in with your details",
"اكتب الاسم والكود": "Enter your name and code",
"الاسم والصف والكود اللي مس نسمة بعتتهم لك.": "Your name, grade and code that Ms Nesma sent you.",
"اختيار الصف الأول من القايمة": "Choose your grade from the list first",
"اختار الصف": "Choose grade",
"لو نسيت الكود، كلم مس نسمة وهي بتعملك واحد جديد.": "If you forgot your code, ask Ms Nesma and she will make you a new one.",
"مش لاقي الكود؟": "Can't find your code?",
"ادخل بكودك المحفوظ": "Sign in with a saved code",
"محفوظة على الجهاز ده — تقدر تمسح أي كود": "Saved on this device — you can remove any code",
"امسح": "Remove",
"هات الكود": "Get your code",
"سجّل من هنا وخد كودك على طول": "Register here and get your code right away",
"طالب جديد؟": "New student?",
"الرياضيات بقت أسهل · Nesma's Math Corner": "Math made easier · Nesma's Math Corner",
"نقاطك:": "Your points:",
"النقاط:": "Points:",
"واجباتك في": "Your homework in",
"واجباتي": "My homework",
"الواجبات": "Homework",
"واجب": "Homework",
"امتحاناتي": "My exams",
"امتحانات": "Exams",
"امتحان": "Exam",
"تحليل أدائي": "My performance",
"تحليل أدائي كله": "My full performance",
"رسائل مس نسمة": "Messages from Ms Nesma",
"رسائل": "Messages",
"المراجعات": "Revisions",
"المتجر": "Store",
"المتجر — كورسات وملازم": "Store — courses and booklets",
"كورسات وملازم ومراجعات — اطلب على واتساب": "Courses, booklets and revisions — order on WhatsApp",
"واتساب": "WhatsApp",
"صورة البروفايل": "Profile photo",
"الصورة": "Photo",
"اختار صورة": "Choose a photo",
"اختار صورة من الموبايل": "Choose a photo from your phone",
"ارفع صورة للطالب": "Upload the student's photo",
"صورتك بتظهر لك ولـ مس نسمة بس. مش بتظهر لأي طالب تاني، ومش في أي صفحة عامة.": "Your photo is visible to you and Ms Nesma only. No other student can see it, and it is not on any public page.",
"أحسن صورة: وشك واضح، مربعة، مش كبيرة.": "Best photo: clear face, square, not too big.",
"الصورة دي مش بتتقرأ. جرب صورة تانية.": "This photo cannot be read. Try another one.",
"مش عارف أقرا الملف.": "Cannot read the file.",
"مش عارف أحفظ الصورة": "Cannot save the photo",
"مش عارف أجيب الصورة. جرب تاني.": "Cannot load the photo. Try again.",
"مفيش صورة لسه.": "No photo yet.",
"بجيب الصورة...": "Loading photo...",
"بنجهّز الصورة...": "Preparing photo...",
"بنرفع...": "Uploading...",
"ابدأ الواجب": "Start homework",
"ابدأ الامتحان": "Start exam",
"ابدأ الامتحان التاني": "Start the second exam",
"تسليم الواجب": "Submit homework",
"تم التسليم": "Submitted",
"تم التسليم · النتيجة عند مس نسمة.": "Submitted · Your result is with Ms Nesma.",
"إجاباتك وصلت. النتيجة عند مس نسمة.": "Your answers arrived. Your result is with Ms Nesma.",
"النتيجة عند مس نسمة.": "Your result is with Ms Nesma.",
"راجع إجاباتك قبل التسليم، التسليم مرة واحدة.": "Check your answers before submitting. You can submit only once.",
"إجاباتك محفوظة على جهازك، مش لازم تستنى.": "Your answers are saved on your device.",
"إجاباتك محفوظة على جهازك — جرب تاني.": "Your answers are saved on your device — try again.",
"سؤال من غير إجابة. تسلم برضو؟": "One question is unanswered. Submit anyway?",
"سؤال من غير إجابة. كمّل الواجب كله والامتحان يفتح.": "One question is unanswered. Finish the whole homework and the exam will open.",
"مش عارف أسلم": "Cannot submit",
"بنسجل تسليمك…": "Submitting your work...",
"وقت الامتحان قفل.": "The exam time is closed.",
"الوقت خلص.": "Time is up.",
"الوقت الباقي": "Time left",
"دقيقة": "min",
"ساعة و": "hour and",
"مرة": "time",
"فاضل": "left",
"شوف نتيجتك": "See your result",
"شوف شهادتك": "See your certificate",
"الشهادة": "Certificate",
"امتحان بدرجة A. شهادتك جاهزة.": "Exam with grade A. Your certificate is ready.",
"الدرجة": "Score",
"الدرجة:": "Score:",
"درجتك:": "Your score:",
"درجتك في الواجب": "Your homework score",
"درجة": "mark",
"درجتين": "marks",
"نسبة": "percent",
"الصح:": "Correct:",
"إجابتك:": "Your answer:",
"غلط": "wrong",
"صح.": "correct.",
"✓ صح": "✓ Correct",
"✗ غلط": "✗ Wrong",
"غلط ·": "wrong ·",
"غلط من": "wrong out of",
"سؤال غلط": "wrong question",
"سؤال بسؤال": "question by question",
"ليه:": "Why:",
"الشرح في سطرين": "Short explanation",
"اقرا الأول:": "Read this first:",
"اقرأ الشرح الأول": "Read the explanation first",
"الشرح قبل ما تبدأ": "Explanation before you start",
"كمّل": "Continue",
"دي مراجعة لأخطائك": "This is a revision of your mistakes",
"ريبورت أخطائك": "Your mistakes report",
"ريبورت أخطائك هيكون جاهز بعد شوية": "Your mistakes report will be ready shortly",
"شوف الريبورت دلوقتي": "See the report now",
"ريبورتك هيفتح الساعة": "Your report opens at",
"تقرير الأخطاء": "Mistakes report",
"بجيب الأخطاء...": "Loading mistakes...",
"بنبعت...": "Sending...",
"بشتغل...": "Working...",
"بنجهز الشاشة...": "Preparing the screen...",
"بنجهز تحليل أدائك…": "Preparing your performance analysis...",
"بنجهز ريبورت أخطائك…": "Preparing your mistakes report...",
"بنحسب...": "Calculating...",
"تحليل الأداء": "Performance analysis",
"أكتر حاجة بتغلط فيها إيه، والخطة اللي تصلحها.": "What you get wrong most, and the plan to fix it.",
"أكتر حاجة بتغلط فيها:": "What you get wrong most:",
"أكتر حاجة محتاجة شغل:": "What needs the most work:",
"مهاراتك": "Your skills",
"المهارات": "Skills",
"الأضعف الأول": "Weakest first",
"الخطة": "Plan",
"خطة قصيرة": "Short plan",
"مهارة": "skill",
"مفيش بيانات مهارات لسه.": "No skills data yet.",
"مفيش بيانات مهارات.": "No skills data.",
"مفيش مهارة بتغلط فيها بشكل متكرر — كمّل كده.": "No skill you keep getting wrong — keep it up.",
"مفيش تسليمات لسه.": "No submissions yet.",
"مفيش تسليمات.": "No submissions.",
"لسه مفيش تسليمات. سلّم أول واجب والتحليل يتبني لوحده.": "No submissions yet. Submit your first homework and the analysis builds itself.",
"بيتحدّث بعد كل واجب وامتحان.": "Updates after every homework and exam.",
"تقدمك": "Your progress",
"اتحسّنت بنسبة": "Improved by",
"أعلى درجة على الامتحان ده، وأسرع وقت لو الدرجات اتساوت.": "Highest score on this exam, then fastest time.",
"الأول على الوحدة: أعلى درجة، وأسرع وقت، وأول تسليم": "First in the unit: highest score, fastest time, first submission",
"إنت الأول على": "You are first in",
"إنت ستار الوحدة": "You are the unit star",
"⭐ ستار الوحدة": "⭐ Unit star",
"ستار-الوحدة-": "unit-star-",
"مفيش واجبات منشورة لصفك دلوقتي.": "No homework published for your grade yet.",
"مفيش حاجات منشورة في المادة دي لصفك دلوقتي.": "Nothing published for your grade in this subject yet.",
"مفيش مراجعات منشورة لصفك لسه.": "No revisions published for your grade yet.",
"مفيش مراجعات لسه.": "No revisions yet.",
"مفيش رسايل لسه.": "No messages yet.",
"مفيش أسئلة لسه.": "No questions yet.",
"عندك رسالة من مس نسمة": "You have a message from Ms Nesma",
"رسالة جديدة": "New message",
"رسالة خاصة": "Private message",
"رسالة للصف": "Class message",
"رسايل الصف بتوصل لكل طلبة الصف، والخاصة ليك إنت بس.": "Class messages go to everyone in the grade; private ones are for you only.",
"رسايل الصف والرسايل الخاصة": "Class and private messages",
"الرسالة": "Message",
"آخر الرسايل": "Latest messages",
"مس نسمة ردت": "Ms Nesma replied",
"مس نسمة ردت على سؤالك": "Ms Nesma replied to your question",
"اسأل مس نسمة": "Ask Ms Nesma",
"أسئلتي": "My questions",
"سؤالك": "Your question",
"ابعت السؤال": "Send question",
"اكتب سؤالك الأول": "Write your question first",
"اكتب سؤالك بالتفصيل، ومس نسمة هترد عليك هنا في المنصة.": "Write your question in detail and Ms Nesma will reply here on the platform.",
"حاجة مش فاهمها؟ اكتبها وهي هترد عليك هنا": "Something you don't understand? Write it and she will reply here",
"افتح أسئلتي وشوف الرد": "Open my questions and see the reply",
"سؤال مستني الرد": "Question waiting for a reply",
"مستني رد": "Waiting for a reply",
"مستني رد مس نسمة": "Waiting for Ms Nesma's reply",
"مستني": "Waiting",
"اتجاوب": "Answered",
"مفيش ردود لسه.": "No replies yet.",
"كلمة السر موجودة في تاب Settings في شيت البيانات.": "The password is in the Settings tab of the data sheet.",
"مش عارف أدخلك": "Cannot log you in",
"بندخل...": "Logging in...",
"في مشكلة في الاتصال. جرب تدخل تاني.": "Connection problem. Try logging in again.",
"مشكلة في الاتصال": "Connection problem",
"مشكلة في الاتصال. جرب تاني.": "Connection problem. Try again.",
"حصل خطأ": "Something went wrong",
"حصل خطأ في الاتصال. جرب تاني.": "Connection error. Try again.",
"النت ضعيف. جرب تاني.": "Weak connection. Try again.",
"مش عارف أبعت": "Cannot send",
"بندور...": "Looking...",
"بنجيب الأسئلة...": "Loading questions...",
"بنجيب الردود...": "Loading replies...",
"بنجيب المراجعات...": "Loading revisions...",
"بنجيب الطلبة...": "Loading students...",
"بنجيب النتايج...": "Loading results...",
"بجيب الامتحانات...": "Loading exams...",
"بنجمع البيانات...": "Collecting data...",
"بنجهز التمرين...": "Preparing the practice...",
"مش عارف أجهز التمرين": "Cannot prepare the practice",
"مش عارف أجيب التحليل": "Cannot load the analysis",
"مش عارف أجيب الريبورت": "Cannot load the report",
"ريفيجن على مقاسك": "Revision made for you",
"مراجعة مستنياك": "A revision is waiting for you",
"مراجعة جديدة نزلت": "A new revision is out",
"مراجعة كل وحدة درس درس": "A revision for every unit, lesson by lesson",
"مراجعة مكتوبة لكل وحدة: الفكرة، القوانين، مثال محلول، وخطأ شائع.": "A written revision for every unit: the idea, the rules, a worked example and a common mistake.",
"افتح المراجعة": "Open revision",
"اعرضي المحتوى": "Show the content",
"مفيش": "None",
"مفيش رقم": "No number",
"بدون اسم": "No name",
"الوقت": "Time",
"آخر دخول": "Last login",
"النوع": "Type",
"منشورة": "Published",
"مسودة": "Draft",
"النقاط على الالتزام والتحسن، مش على السرعة": "Points are for consistency and improvement, not speed",
"جريد ٣": "Grade 3",
"جريد ٦": "Grade 6",
"بريب ١": "Prep 1",
"بريب ٢": "Prep 2",
"إنترناشونال": "International",
"ناشيونال": "National",
"خاص — عربي": "Private — Arabic",
"كل الصفوف": "All grades",
"كل المسارات": "All tracks",
"طالب": "Student",
"الطالب": "Student",
"الطلبة": "Students",
"لوحة مس نسمة": "Ms Nesma's panel",
"تقرير الطالب": "Student report"
};
  var FRAG = [

    ['جاوب وبعدها اضغط تسليم','Answer, then press Submit'],
    ['من أول ما تدوس «ابدأ»','from the moment you press "Start"'],
    ['بس، والوقت مش بيقف','only, and the timer does not stop'],
    ['على اللي غلطت فيه','on what you got wrong'],
    ['ريبورت الأخطاء','Mistakes report'],
    ['مراجعة مستنياك','revision waiting for you'],
    ['الجبر والتحليل','Algebra and Factorization'],
    ['ابدأ الامتحان','Start exam'],
    ['محاولة واحدة','one attempt'],
    ['إنترناشونال','International'],
    ['تحليل أدائي','My performance'],
    ['باقي الوحدة','rest of the unit'],
    ['واجباتك في','Your homework in'],
    ['قول مشكلتك','Tell me your problem'],
    ['الرياضيات','Math'],
    ['ناشيونال','National'],
    ['الثلاثاء','Tue'],
    ['الأربعاء','Wed'],
    ['مس نسمة','Ms Nesma'],
    ['الاثنين','Mon'],
    ['الاتنين','Mon'],
    ['رياضيات','Math'],
    [' mark ·',' marks ·'],
    ['جريد ٣','Grade 3'],
    ['جريد ٦','Grade 6'],
    ['الخميس','Thu'],
    ['الجمعة','Fri'],
    ['الوحدة','Unit'],
    ['دقيقة','min'],
    ['ثانية','sec'],
    ['سلّمت','Submitted'],
    ['السبت','Sat'],
    ['الأحد','Sun'],
    ['ساينس','Science'],
    ['درجة','mark'],
    ['شامل','comprehensive'],
    ['واجب','Homework'],
    ['جريد','Grade'],
    ['بريب','Prep'],
    ['بس،','only,'],
  ];
  var RULES = [
    [/\((\d+)\s*سؤال\)/, '($1 questions)'],
    [/\((\d+)\s*سؤال\s*·\s*(\d+)\s*min\)/, '($1 questions · $2 min)'],
    [/^(\d+) من (\d+)$/, '$1 of $2'],
    [/^وقت الحل:\s*(.*?)\s*ث$/, 'Time taken: $1 sec'],
    [/^وقت الحل:\s*(.*)$/, 'Time taken: $1'],
    [/^(\d+)\s*ث$/, '$1 sec'],
    [/^إجابتك:\s*(.*?)\s*·\s*الصح:\s*(.*)$/, 'Your answer: $1 · Correct: $2'],
    [/^(\d+)\s*غلط$/, '$1 wrong'],
    [/^(\d+)\)\s*اقرأ الشرح الأول$/, '$1) Read the explanation first'],
    [/^(\d+)\s*ث$/, '$1 sec'],
    [/^اكتب الحاجة اللي مش عارف تحلها.*$/, 'Type what you cannot solve and the platform prepares an explanation, a worked example and a question for you.'],
    [/^جريد\s*6$/, 'Grade 6'],
    [/^جريد\s*3$/, 'Grade 3'],
    [/^بريب\s*1$/, 'Prep 1'],
    [/^بريب\s*2$/, 'Prep 2'],
    [/^أهلاً\s+(.+)$/, 'Hi $1'],
    [/^نقاطك:\s*(.*)$/, 'Your points: $1'],
    [/^عندك\s+(.+)$/, 'You have $1'],
    [/^الوقت الباقي\s*(.*)$/, 'Time left $1'],
    [/^ساعة و\s*(.+)$/, '$1 hours'],
    [/^فاضل\s*(.+)$/, '$1 left'],
    [/^درجتك:\s*(.*)$/, 'Your score: $1'],
    [/^الدرجة:\s*(.*)$/, 'Score: $1'],
    [/^آخر ميعاد:\s*(.*)$/, 'Due: $1'],
    [/^متأخر:\s*(.*)$/, 'Late: $1'],
    [/^·\s*الصح:\s*(.*)$/, '· Correct: $1'],
    [/^·\s*الكود:\s*(.*)$/, '· Code: $1'],
    [/^·\s*الوقت:\s*(.*)$/, '· Time: $1'],
    [/^·\s*آخر دخول\s*(.*)$/, '· Last login $1'],
    [/^·\s*متأخر:\s*(.*)$/, '· Late: $1'],
    [/^·\s*اتقرت\s*$/, '· read'],
    [/^·\s*مفيش متأخرات\s*$/, '· nothing late'],
    [/^(\d+)\s*أسئلة\s*·\s*(.*)$/, '$1 questions · $2'],
    [/^امتحان\s+(.+)$/, 'Exam $1']
  ];
  var AR = /[\u0600-\u06FF]/;
  function digits(s){
    return s.replace(/[\u0660-\u0669]/g, function(c){ return String(c.charCodeAt(0)-0x0660); });
  }
  function tr(s){
    var raw = s, lead = '', trail = '';
    var m = raw.match(/^\s*/); if (m) lead = m[0];
    m = raw.match(/\s*$/); if (m) trail = m[0];
    var core0 = raw.trim();
    if (!core0) return s;
    if (D[core0] !== undefined) return lead + D[core0] + trail;
    var core = digits(core0);
    if (D[core] !== undefined) return lead + D[core] + trail;
    var stripped = core.replace(/^[^\u0600-\u06FFA-Za-z0-9]+/, '');
    if (stripped !== core && D[stripped] !== undefined) return lead + D[stripped] + trail;
    for (var i=0;i<RULES.length;i++){
      if (RULES[i][0].test(core)) return lead + core.replace(RULES[i][0], RULES[i][1]) + trail;
    }
    var frag = core;
    for (var f=0;f<FRAG.length;f++){ if (frag.indexOf(FRAG[f][0])>=0) frag = frag.split(FRAG[f][0]).join(FRAG[f][1]); }
    if (frag !== core && !AR.test(frag)) return lead + frag + trail;
    if (frag !== core) return lead + frag + trail;
    if (!AR.test(core)) return s;
    return lead + core + trail;
  }
  function fixAttrs(el){
    ['placeholder','title','aria-label'].forEach(function(a){
      var v = el.getAttribute && el.getAttribute(a);
      if (v && AR.test(v)) {
        var nv = tr(v);
        if (nv !== v) el.setAttribute(a, nv);
      }
    });
  }
  function walk(root){
    if (!root) return;
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null, false);
    var n, list = [];
    while ((n = w.nextNode())) list.push(n);
    list.forEach(function(node){
      var v = node.nodeValue;
      if (!v || !AR.test(v)) return;
      var nv = tr(v);
      if (nv !== v) node.nodeValue = nv;
    });
    var els = root.querySelectorAll ? root.querySelectorAll('[placeholder],[title],[aria-label]') : [];
    for (var i=0;i<els.length;i++) fixAttrs(els[i]);
  }
  function boot(){
    try {
      document.documentElement.lang = 'en';
      document.documentElement.dir = 'ltr';
    } catch(e){}
    walk(document.body);
    try {
      new MutationObserver(function(muts){
        for (var i=0;i<muts.length;i++){
          var m = muts[i];
          if (m.type === 'childList') {
            for (var j=0;j<m.addedNodes.length;j++){
              var nd = m.addedNodes[j];
              if (nd.nodeType === 3) { var nv = tr(nd.nodeValue); if (nv !== nd.nodeValue) nd.nodeValue = nv; }
              else if (nd.nodeType === 1) { walk(nd); fixAttrs(nd); }
            }
          } else if (m.type === 'characterData') {
            var n2 = m.target, nv2 = tr(n2.nodeValue);
            if (nv2 !== n2.nodeValue) n2.nodeValue = nv2;
          } else if (m.type === 'attributes') {
            fixAttrs(m.target);
          }
        }
      }).observe(document.body, {childList:true, subtree:true, characterData:true, attributes:true, attributeFilter:['placeholder','title','aria-label']});
    } catch(e){}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();

