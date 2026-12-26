# MINDY AI

مساعد مذاكرة ذكي بيشتغل على جهازك: تلخيص مستندات، امتحانات من نصك، كروت مراجعة، مترجم، مخطط مهام، ومدرّس دردشة.
تطبيق ويب واحد (PWA) بيتثبّت على شاشة الموبايل وبيشتغل من غير نت في كل حاجة مش محتاجة موديل.

## تشغيله

مفيش بناء ولا تثبيت. أي سيرفر ملفات ساكن بيمشي:

```bash
# من جوه المجلد
python3 -m http.server 8000
# وبعدين افتح http://localhost:8000
```

أو ارفعه زي ما هو على GitHub Pages / Netlify / أي استضافة ملفات ساكنة.

> لازم يفتح من `http://` أو `https://` عشان الـ Service Worker يشتغل. لو فتحت `index.html` بالدبل كليك، التطبيق هيشتغل بس من غير أوفلاين ومن غير تثبيت.

## مفتاح Gemini

المحرّك المحلي شغال من غير أي مفتاح: قراءة PDF وDOCX، تلخيص استخلاصي، امتحانات من النص، قاموس أوفلاين، ومخطط.
المفتاح بيفتح حاجتين بس: **مدرّس الدردشة** و**تلخيص أذكى** للنصوص الطويلة.

1. هات مفتاح مجاني من [Google AI Studio](https://aistudio.google.com/apikey).
2. حطه في مكان واحد في `app.js`:

```js
const DEFAULT_GEMINI_KEY = ''; // <- هنا
```

3. أو سيبه فاضي وحطه من داخل التطبيق: الإعدادات ← مفتاح Gemini. المفتاح بيتخزن على الجهاز بس.

**المفتاح في موقع ساكن يعني إنه مقروء لأي حد يفتح الصفحة.** متحطش مفتاح متعلق بحساب مهم، واعتبر إن أسوأ حاجة ممكن تحصل إن حد يستهلك حصة الاستخدام. مفيش أي بيانات تانية بتخرج من الجهاز.

## حدود الطبقة المجانية

- ١٥ طلب في الدقيقة، ٥٠٠ طلب في اليوم لكل مشروع (بتتشارك بين كل مستخدمي نفس المفتاح).
- الحصة بتترجع الساعة ١٠ صباحًا بتوقيت القاهرة (منتصف الليل بتوقيت المحيط الهادي).
- التطبيق بيبعت طلب واحد لكل إجراء، من غير إعادة محاولة، وبيخزّن نتيجة التلخيص عشان ما يطلبش نفس الحاجة مرتين.
- لما الحصة تخلص، التطبيق بيقول كده في سطر واحد وبيفضل شغال على المحرّك المحلي.

## الخصوصية والبيانات

كل حاجة بتتخزن في متصفحك (`localStorage`): المهام، الملخصات، المحادثات، الكروت، والمفتاح. مفيش سيرفر بيستقبل حاجة.
الطلبات بتروح لـ Google بس لما تستخدم الدردشة أو التلخيص الذكي. الترجمة الأونلاين بتروح لـ MyMemory، والقاموس شغال أوفلاين.

## الهيكل

```
index.html            شاشات التطبيق (HTML فقط، من غير منطق)
styles.css            التصميم: دارك، تدرّج بنفسجي ← أزرق، RTL كامل بخصائص منطقية
i18n.js               كل النصوص عربي/إنجليزي
dict.js               قاموس عربي/إنجليزي للاستخدام أوفلاين
engine.js             المحرّك: قراءة PDF/DOCX، التلخيص، توليد الأسئلة، الترجمة، طبقة Gemini
app.js                الحالة، التوجيه، الشاشات، الحفظ المحلي
tools.js              شاشات الأدوات: التلخيص، الكروت، الامتحان، الترجمة
sw.js                 Service Worker: تخزين الواجهة للأوفلاين
manifest.webmanifest  بيانات التثبيت على الشاشة الرئيسية
```

مفيش أدوات بناء ولا تبعيات. عدّل الملف وحدّث الصفحة.

## الترخيص

MIT — شوف [LICENSE](LICENSE).

---

# MINDY AI (English)

A study assistant that runs on your device: document summaries, quizzes built from your own text, flashcards, a translator, a planner, and a chat tutor. One web app (PWA) that installs to a phone home screen and works offline for everything that does not need a model.

## Run it

No build step, no install. Any static file server works:

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

Deploy the folder as-is to GitHub Pages, Netlify, or any static host.

> Serve it over `http://` or `https://` so the service worker can register. Opening `index.html` from the filesystem works, but without offline caching or install.

## Gemini key

The local engine needs no key: PDF and DOCX reading, extractive summaries, quizzes generated from your text, an offline dictionary, and the planner. A key switches on exactly two things: the **chat tutor** and a **smarter summary** for long texts.

1. Get a free key from [Google AI Studio](https://aistudio.google.com/apikey).
2. Put it in one place in `app.js`:

```js
const DEFAULT_GEMINI_KEY = ''; // <- here
```

3. Or leave it empty and paste it in the app: Settings -> Gemini key. It is stored on the device only.

**A key in a static site is readable by anyone who opens the page.** Do not use a key tied to an important account, and assume the worst case is someone spending its quota. Nothing else leaves the device.

## Free-tier limits

- 15 requests per minute, 500 per day per project (shared by everyone using the same key).
- Quota resets at midnight Pacific (10:00 in Cairo).
- The app makes one request per action, never retries in a loop, and caches summaries so the same document is never sent twice.
- When the quota is gone the app says so in one line and keeps working on the local engine.

## Privacy and data

Everything lives in your browser (`localStorage`): tasks, summaries, chats, cards, and the key. No server receives anything. Requests go to Google only when you use chat or the AI summary; online translation goes to MyMemory; the dictionary is offline.

## Layout

See the table above; the same structure applies.

## Licence

MIT - see [LICENSE](LICENSE).
