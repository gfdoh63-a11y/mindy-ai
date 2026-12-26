/* ═══════════════════════════════════════════════════════════
   MINDY AI — offline Arabic ↔ English lexicon
   Compact "arabic|english" lines, parsed at load.
   Coverage is honest: common vocabulary and everyday phrases.
   ═══════════════════════════════════════════════════════════ */

const DICT_RAW = `
# pronouns and function words
أنا|I
انت|you
أنت|you
انتي|you
هو|he
هي|she
احنا|we
إحنا|we
نحن|we
هم|they
انتم|you
هما|they
ده|this
دي|this
دول|these
ذلك|that
اللي|which
الذي|which
ماذا|what
إيه|what
ايه|what
لماذا|why
ليه|why
كيف|how
إزاي|how
ازاي|how
متى|when
إمتى|when
اين|where
أين|where
فين|where
مين|who
من|who
كم|how many
هل|do
نعم|yes
أيوه|yes
لأ|no
و|and
أو|or
لكن|but
لأن|because
عشان|because
إذا|if
لو|if
ثم|then
أيضا|also
كمان|also
فقط|only
بس|but
جدا|very
كتير|many
قليل|few
كل|all
بعض|some
شيء|thing
حاجة|thing
أشياء|things
نفس|same
آخر|other
أخرى|other

# qualities
جديد|new
قديم|old
كبير|big
صغير|small
طويل|long
قصير|short
جيد|good
سيء|bad
سعيد|happy
حزين|sad
سريع|fast
بطيء|slow
سهل|easy
صعب|difficult
مهم|important
جميل|beautiful
قوي|strong
ضعيف|weak
ساخن|hot
بارد|cold
واضح|clear
غامض|unclear
دقيق|accurate
صحيح|correct
خطأ|wrong
ممكن|possible
مستحيل|impossible
جاهز|ready
مشغول|busy
متاح|available
مجاني|free
رخيص|cheap
غالي|expensive
مشابه|similar
مختلف|different
أساسي|basic
متقدم|advanced

# numbers
واحد|one
اثنان|two
اثنين|two
ثلاثة|three
أربعة|four
خمسة|five
ستة|six
سبعة|seven
ثمانية|eight
تسعة|nine
عشرة|ten
أحد عشر|eleven
اثنا عشر|twelve
عشرون|twenty
ثلاثون|thirty
خمسون|fifty
مئة|hundred
مائة|hundred
ألف|thousand
مليون|million
نصف|half
ربع|quarter
أول|first
ثاني|second
ثالث|third
أخير|last

# time
وقت|time
ساعة|hour
دقيقة|minute
ثانية|second
يوم|day
أسبوع|week
شهر|month
سنة|year
عام|year
صباح|morning
مساء|evening
ليل|night
نهار|daytime
اليوم|today
أمس|yesterday
غدا|tomorrow
بكرة|tomorrow
الآن|now
دلوقتي|now
بعد|after
قبل|before
دائما|always
أبدا|never
أحيانا|sometimes
عادة|usually
مبكر|early
متأخر|late
سريعا|quickly
ببطء|slowly
قريبا|soon

# days and months
السبت|Saturday
الأحد|Sunday
الاثنين|Monday
الثلاثاء|Tuesday
الأربعاء|Wednesday
الخميس|Thursday
الجمعة|Friday
يناير|January
فبراير|February
مارس|March
أبريل|April
مايو|May
يونيو|June
يوليو|July
أغسطس|August
سبتمبر|September
أكتوبر|October
نوفمبر|November
ديسمبر|December

# study and school
مدرسة|school
جامعة|university
كلية|college
درس|lesson
دروس|lessons
فصل|chapter
كتاب|book
كتب|books
قلم|pen
ورقة|paper
صفحة|page
امتحان|exam
اختبار|test
سؤال|question
أسئلة|questions
إجابة|answer
واجب|homework
مذاكرة|studying
دراسة|study
طالب|student
طلاب|students
أستاذ|teacher
معلم|teacher
منهج|curriculum
شرح|explanation
ملاحظة|note
ملاحظات|notes
ملخص|summary
مراجعة|review
فهم|understanding
معرفة|knowledge
علم|science
رياضيات|mathematics
فيزياء|physics
كيمياء|chemistry
أحياء|biology
تاريخ|history
جغرافيا|geography
فلسفة|philosophy
لغة|language
عربي|Arabic
إنجليزي|English
كلمة|word
كلمات|words
جملة|sentence
فقرة|paragraph
معنى|meaning
تعريف|definition
قاعدة|rule
مثال|example
نتيجة|result
سبب|reason
هدف|goal
خطة|plan
مكتبة|library
مكتب|desk
حاسوب|computer
كمبيوتر|computer
تطبيق|application
برنامج|program
شاشة|screen
ملف|file
بيانات|data
شبكة|network
إنترنت|internet
هاتف|phone
موبايل|mobile
بحث|research
مصدر|source
دليل|evidence
طريقة|method
عملية|process
نظام|system
قيمة|value
قياس|measurement
معادلة|equation
نظرية|theory
تجربة|experiment
استنتاج|conclusion
تحليل|analysis
مفهوم|concept
موضوع|topic
مقال|essay
فكرة|idea
مشكلة|problem
حل|solution
تدريب|training
تمرين|exercise
مشروع|project
عرض|presentation
تقرير|report
خريطة|map
رسم|drawing
شكل|shape
عدد|number
جزء|part
نوع|type
مستوى|level
درجة|grade
نقطة|point
سطر|line
عمود|column
جدول|table

# science and nature
ماء|water
هواء|air
أرض|earth
سماء|sky
شمس|sun
قمر|moon
نجم|star
نجوم|stars
ضوء|light
ظلام|darkness
حرارة|heat
طاقة|energy
قوة|force
حركة|motion
سرعة|speed
كتلة|mass
ذرة|atom
جزيء|molecule
خلية|cell
نبات|plant
حيوان|animal
إنسان|human
دم|blood
قلب|heart
مخ|brain
عقل|mind
جسم|body
مرض|disease
دواء|medicine
صحة|health
غذاء|food
أكل|food
مطعم|restaurant
بيت|house
منزل|home
غرفة|room
باب|door
نافذة|window
شارع|street
مدينة|city
قرية|village
بلد|country
مصر|Egypt
عالم|world
حياة|life
موت|death
حب|love
سلام|peace
حرب|war
عمل|work
شغل|work
وظيفة|job
مال|money
فلوس|money
سوق|market
سعر|price
شركة|company
اجتماع|meeting
رسالة|message
خبر|news
صورة|image
فيديو|video
صوت|sound
موسيقى|music
لعبة|game
رحلة|trip
سيارة|car
طائرة|plane
قطار|train
طريق|road
بحر|sea
نهر|river
جبل|mountain
شجرة|tree
مطر|rain
ثلج|snow
رياح|wind
نار|fire

# verbs
يكون|be
كان|was
يعمل|do
عمل|did
يقول|say
قال|said
يذهب|go
ذهب|went
يجيء|come
جاء|came
يرى|see
رأى|saw
يعرف|know
عرف|knew
يفهم|understand
فهم|understood
يتعلم|learn
تعلم|learned
يدرس|study
درس|studied
يقرأ|read
قرأ|read
يكتب|write
كتب|wrote
يسمع|hear
سمع|heard
يتكلم|speak
تكلم|spoke
يسأل|ask
سأل|asked
يجيب|answer
أجاب|answered
يأخذ|take
أخذ|took
يعطي|give
أعطى|gave
يجد|find
وجد|found
يستخدم|use
استخدم|used
يحتاج|need
احتاج|needed
يريد|want
أراد|wanted
يستطيع|can
يجب|must
بدأ|started
ينتهي|end
انتهى|ended
يحاول|try
حاول|tried
يساعد|help
ساعد|helped
يفكر|think
فكر|thought
يحب|love
أحب|liked
يكره|hate
يفتح|open
فتح|opened
يغلق|close
أغلق|closed
يشتري|buy
اشترى|bought
يبيع|sell
بنى|built
يصنع|make
صنع|made
يحل|solve
يشرح|explain
شرح|explained
يكرر|repeat
راجع|reviewed
حفظ|memorize
يتذكر|remember
نسي|forgot
يفشل|fail
نجح|succeed
ربح|win
خسر|lose
استمر|continue
يعيش|live
يموت|die
ياكل|eat
يشرب|drink
ينام|sleep
يستيقظ|wake up
يمشي|walk
يجري|run
يسبح|swim
يجلس|sit
يقف|stand
يلعب|play
يضحك|laugh
يبكي|cry
ينظر|look
يستمع|listen
يزيد|increase
يقل|decrease
يقارن|compare
يحدد|define
يقيس|measure
يحسب|calculate
يلاحظ|notice
يختار|choose
يقرر|decide
يوافق|agree
يرفض|refuse

# positions and connectors
هنا|here
هناك|there
فوق|above
تحت|under
داخل|inside
خارج|outside
بين|between
مع|with
بدون|without
عن|about
في|in
على|on
إلى|to
من|from
حتى|until
خلال|during
أمام|in front of
خلف|behind
قريب|near
بعيد|far
يمين|right
شمال|left

# everyday phrases
كيف حالك|how are you
ما اسمك|what is your name
اسمي|my name is
صباح الخير|good morning
مساء الخير|good evening
تصبح على خير|good night
شكرا|thank you
شكرا جزيلا|thank you very much
عفوا|you are welcome
من فضلك|please
آسف|sorry
لا أفهم|I do not understand
أفهم|I understand
لا أعرف|I do not know
ماذا تعني|what do you mean
كم الساعة|what time is it
أين أنت|where are you
أنا بخير|I am fine
إلى اللقاء|goodbye
مع السلامة|goodbye
بالتوفيق|good luck
لا مشكلة|no problem
بالتأكيد|of course
ربما|maybe
حسنا|okay
ممكن تساعدني|can you help me
أحتاج مساعدة|I need help
ما هذا|what is this
أريد أن أتعلم|I want to learn
أنا طالب|I am a student
أنا أدرس|I am studying
الامتحان غدا|the exam is tomorrow
لدي سؤال|I have a question
هل يمكنك الشرح|can you explain
أعد من فضلك|please repeat
أتحدث الإنجليزية|I speak English
كم عمرك|how old are you
من أين أنت|where are you from
أنا من مصر|I am from Egypt
ماذا تفعل|what are you doing
أنا أعمل|I am working
هذا مهم|this is important
هذا صعب|this is difficult
هذا سهل|this is easy
أنا جاهز|I am ready
لست متأكدا|I am not sure
في الحقيقة|in fact
على سبيل المثال|for example
باختصار|in short
في النهاية|in the end
من ناحية أخرى|on the other hand
بالإضافة إلى ذلك|in addition
على أي حال|anyway
في الوقت الحالي|currently
كل يوم|every day
كل أسبوع|every week
بعد قليل|soon
منذ وقت طويل|a long time ago
في المستقبل|in the future
في الماضي|in the past
مرحبا|hello
أهلا وسهلا|welcome
ما رأيك|what do you think
أنا موافق|I agree
لا أوافق|I disagree
هذا صحيح|that is correct
هذا خطأ|that is wrong
أعد المحاولة|try again
انتبه|be careful
استمر|continue
ابدأ الآن|start now
لا تقلق|do not worry
أنا فخور بك|I am proud of you
ماذا يعني هذا|what does this mean
كيف أقول|how do I say
أريد أن أسأل|I want to ask
هل هذا صحيح|is this correct
لا أعرف بعد|I do not know yet
أنا متعب|I am tired
أنا سعيد|I am happy
أنا جائع|I am hungry
أين الحمام|where is the bathroom
كم الثمن|how much is it
أريد هذا|I want this
لا أريد|I do not want
ساعدني من فضلك|please help me
ما الوقت|what time
أنا لا أفهم العربية|I do not understand Arabic
هل تتكلم الإنجليزية|do you speak English
قل ذلك مرة أخرى|say that again
بصوت أعلى|louder
أبطأ قليلا|a little slower
اكتبها من فضلك|please write it

# school science: biology, chemistry, physics, maths
الجهاز العصبي|nervous system
الجهاز العصبي المركزي|central nervous system
الجهاز العصبي الطرفي|peripheral nervous system
الخلية العصبية|neuron
العصبون|neuron
السيال العصبي|nerve impulse
السيال|impulse
السيالات|impulses
المحور|axon
المحور الأسطواني|axon
التشعبات|dendrites
غمد الميالين|myelin sheath
الميالين|myelin
الغمد|sheath
المشبك|synapse
الشق المشبكي|synaptic cleft
الناقل العصبي|neurotransmitter
النواقل الكيميائية|neurotransmitters
المخ|brain
الحبل الشوكي|spinal cord
السمبثاوي|sympathetic
النظير سمبثاوي|parasympathetic
المنعكس|reflex
المنعكسات|reflexes
العضلة|muscle
العضلات|muscles
العصب|nerve
الأعصاب|nerves
الغدة|gland
الهرمون|hormone
الهرمونات|hormones
المستقبلات|receptors
التنبيه|stimulus
الاستجابة|response
جهد الغشاء|membrane potential
إزالة الاستقطاب|depolarization
الاستقطاب|polarization
الصوديوم|sodium
البوتاسيوم|potassium
الأكسجين|oxygen
ثاني أكسيد الكربون|carbon dioxide
الجلوكوز|glucose
البروتين|protein
الكربوهيدرات|carbohydrates
الدهون|fats
الحمض النووي|DNA
الكروموسوم|chromosome
الجين|gene
الوراثة|heredity
التكاثر|reproduction
الخلية|cell
الخلايا|cells
النواة|nucleus
السيتوبلازم|cytoplasm
الغشاء|membrane
البلاستيدات الخضراء|chloroplasts
الكلوروفيل|chlorophyll
البناء الضوئي|photosynthesis
التنفس الخلوي|cellular respiration
الأيض|metabolism
الإنزيم|enzyme
الدم|blood
القلب|heart
الرئة|lung
الكلية|kidney
الكبد|liver
الجهاز الهضمي|digestive system
الجهاز التنفسي|respiratory system
الجهاز الدوري|circulatory system
الضغط|pressure
السرعة|speed
التسارع|acceleration
القوة|force
الطاقة|energy
الكتلة|mass
الوزن|weight
الجهد|potential
التيار|current
المقاومة|resistance
الذرة|atom
الجزيء|molecule
المركب|compound
العنصر|element
التفاعل الكيميائي|chemical reaction
الحمض|acid
القاعدة|base
الأكسدة|oxidation
الاختزال|reduction
المعادلة|equation
المتجه|vector
المشتقة|derivative
التكامل|integral
الاحتمال|probability
المتوسط|average
النسبة|ratio
المثلث|triangle
الدائرة|circle
الزاوية|angle
النقل|transport
يزيد|increases
يقل|decreases
يرتفع|rises
ينخفض|falls
`;

const DICT = {
  ar2en: Object.create(null),
  en2ar: Object.create(null),
  arPhrases: [],
  enPhrases: [],
  size: 0,

  normAr(s) {
    return s
      .replace(/[\u064B-\u0652\u0670\u0640\u06D6-\u06ED]/g, '')
      .replace(/[أإآٱ]/g, 'ا')
      .replace(/ى/g, 'ي')
      .replace(/ة/g, 'ه')
      .replace(/ؤ/g, 'و')
      .replace(/ئ/g, 'ي')
      .trim();
  },

  normEn(s) {
    return s.toLowerCase().replace(/[^a-z'\- ]/g, '').trim();
  },

  init() {
    const lines = DICT_RAW.split('\n');
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line || line[0] === '#') continue;
      const cut = line.indexOf('|');
      if (cut < 0) continue;
      const ar = line.slice(0, cut).trim();
      const en = line.slice(cut + 1).trim();
      if (!ar || !en) continue;
      const arKey = this.normAr(ar);
      const enKey = this.normEn(en);
      if (arKey && !this.ar2en[arKey]) this.ar2en[arKey] = en;
      if (enKey && !this.en2ar[enKey]) this.en2ar[enKey] = ar;
      if (ar.indexOf(' ') > 0) this.arPhrases.push([arKey, en]);
      if (en.indexOf(' ') > 0) this.enPhrases.push([enKey, ar]);
      this.size++;
    }
    this.arPhrases.sort((a, b) => b[0].split(' ').length - a[0].split(' ').length);
    this.enPhrases.sort((a, b) => b[0].split(' ').length - a[0].split(' ').length);
  },

  /* Longest phrase match at position i of a token list. */
  matchPhrase(tokens, i, table, maxLen) {
    for (let n = Math.min(maxLen, tokens.length - i); n >= 2; n--) {
      const probe = tokens.slice(i, i + n).join(' ');
      for (let p = 0; p < table.length; p++) {
        if (table[p][0] === probe) return { out: table[p][1], used: n };
      }
    }
    return null;
  }
};

DICT.init();
