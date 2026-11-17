# ডাইনামিক Multi-R2 Storage ও Movie Upload

## কী তৈরি হবে
- অ্যাডমিন প্যানেলে R2 Storage Manager: যতগুলো storage connection যোগ করা হবে, ততগুলো আলাদা upload/storage view ও navigation item তৈরি হবে—কোনো পাঁচ-connection সীমা থাকবে না।
- অ্যাডমিন connection যোগ, সম্পাদনা, চালু/বন্ধ, connection test, priority পরিবর্তন ও নিরাপদে archive/delete করতে পারবেন। Secret Access Key কখনো browser-এ ফেরত যাবে না।
- প্রতিটি storage-র upload queue, progress, retry/failure state, history, movie list, health এবং পাওয়া গেলে প্রকৃত usage আলাদা থাকবে। Manual নির্বাচন সবসময় থাকবে; priority ও নির্ভরযোগ্য usage-ভিত্তিক নির্বাচন ঐচ্ছিক হবে।
- 2–5 GB ভিডিওর জন্য resumable S3 multipart upload, pause/resume, retry, cancel, complete/abort এবং প্রতি storage-এ আলাদা session থাকবে। কোনো ব্যর্থতা অন্য storage-র upload বদলাবে না।
- আপলোড করা ভিডিও দু’ভাবেই ব্যবহার হবে: (১) স্বতন্ত্র Movies catalog, (২) বিদ্যমান Series-এর Episode-এ বেছে যুক্ত করা। প্রতিটি রেকর্ডে আসল storage ID, bucket ও object key থাকবে; আগে থাকা URL স্বয়ংক্রিয়ভাবে সরানো বা স্থানান্তর করা হবে না।
- Movie/episode playback-এর জন্য সঠিক storage থেকে স্বল্পমেয়াদি private link তৈরি হবে; বিদ্যমান নীতি অনুযায়ী ভিডিও নতুন ট্যাবে খুলবে, অ্যাপের ভেতরে player যোগ হবে না। Premium playback অনুমতি server-side যাচাই হবে।
- Connection-এ movie থাকলে সরাসরি মুছে ফেলার আগে সতর্কতা দেখাবে; movie/history-র provenance অক্ষুণ্ণ রাখতে ব্যবহৃত connection-কে archive/disable করা হবে, তার object বা movie record মুছবে না।

## কাজের ধাপ
1. বিদ্যমান R2 সেটআপ ও series/season/episode flow অক্ষত রেখে additive database schema যোগ করা: connections, encrypted credential records, movies, upload sessions/history এবং episode-এ nullable storage reference; foreign key, indexes, RLS ও প্রয়োজনীয় grants একই migration-এ।
2. Server-side encryption key Lovable Cloud secret হিসেবে তৈরি; authenticated Edge Functions-এ admin role যাচাই, credentials encrypt/decrypt, connection CRUD/test, R2 actions, multipart lifecycle, usage ও signed playback পরিচালনা। Client শুধু metadata ও স্বল্পমেয়াদি signed URL পাবে।
3. R2 Manager UI, dynamic per-connection upload sections, connection health/priority, independent queues/history, progress, search/filter, confirmation dialogs ও dynamic admin navigation তৈরি।
4. Movies catalog ও episode linking-এ storage provenance সংরক্ষণ; private playback-এর authenticated user, premium status ও time-limited link যাচাই সংযুক্ত করা।
5. বিদ্যমান একক R2 setup থাকলে সেটি নিরাপদে নতুন connection-এ গ্রহণ করার পথ রাখা; পুরোনো episode URL-কে স্বয়ংক্রিয়ভাবে R2 asset হিসেবে ধরে নেওয়া বা কোনো ভিডিও সরানো হবে না।
6. বাস্তব R2 credentials/permissions থাকলে একাধিক connection test, পৃথক ও concurrent upload, multipart resume/abort, failed-connection isolation, episode/movie playback এবং connection archive যাচাই; পাশাপাশি সম্পর্কিত unit tests ও preview error log পরীক্ষা।

## প্রযুক্তিগত সিদ্ধান্ত ও সীমা
- Connection secrets database-এ শুধু authenticated server function দিয়ে encrypt করা অবস্থায় থাকবে; encryption key backend secret store-এ থাকবে। Secret value বা decrypt করা credentials কোনো frontend response, browser storage, log, বা URL-এ থাকবে না।
- Public app code Cloudflare credentials বা provider API সরাসরি ব্যবহার করবে না; বিদ্যমান admin session separation বজায় রেখে প্রতিটি সংবেদনশীল কাজ server-side admin authorization-এ সীমাবদ্ধ থাকবে।
- Multipart upload browser থেকে নির্বাচিত নির্দিষ্ট connection-এর signed part URLs ব্যবহার করবে। Resume-এর জন্য session/part progress সংরক্ষিত হবে; browser বন্ধ/ডিভাইস বদলালে পুনরায় চালিয়ে যাওয়া provider ও browser-এর বাস্তব support অনুযায়ী যাচাই হবে।
- Storage usage বা health বাস্তব provider response না পেলে “পাওয়া যায়নি” দেখাবে; 20 GB কেবল আগের display-reference-এ থাকলে আনুমানিক তুলনা হিসেবে থাকবে, কখনো upload cap হবে না। Least-used নির্বাচন নির্ভরযোগ্য usage না পেলে চালু হবে না।
- Cloudflare R2 এবং সংরক্ষণ/অনুরোধের provider charge হতে পারে; অ্যাপ কোনো নির্দিষ্ট quota বা অন্তর্ভুক্ত free allowance দাবি করবে না।
- “Unlimited” বলতে অ্যাপে কৃত্রিম connection limit না রাখা; বাস্তব সীমা Lovable Cloud, R2 account/credentials, database এবং provider rate/size limits দ্বারা নির্ধারিত হবে।