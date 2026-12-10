# প্রজেক্ট স্থানান্তর পরিচালনা প্যানেল

## কী তৈরি হবে
- `/admin/project-transfers`-এ admin-only প্যানেল: যুক্ত Lovable account-এর workspace ও project তালিকা, খোঁজা/ফিল্টার, সাম্প্রতিক স্থানান্তর, যাচাইকৃত/অযাচাইকৃত ফল এবং প্রকৃত কার্যকলাপের হিসাব।
- Lovable-এর account connector দিয়ে প্রকৃত OAuth সংযোগ ও server-side project তালিকা; access key এনক্রিপ্ট করে রাখা হবে, browser-এ token যাবে না।
- স্থানান্তরটি Lovable-এর নিজস্ব Project settings → Transfer ownership ধাপে পরিচালিত হবে। প্যানেল শুধু তখনই সফল বলবে যখন destination account-এ একই project ID দেখা যাবে; progress বানিয়ে দেখাবে না।
- কার্যকলাপের ইতিহাস admin-দের জন্য সংরক্ষণ ও Realtime-এ আপডেট হবে।

## যাচাইকৃত সীমা ও পূর্বশর্ত
- Lovable API-তে project/workspace পড়ার সুবিধা আছে, কিন্তু project ownership transfer endpoint নেই। তাই transfer action Lovable-এর নিজস্ব UI-তেই সম্পন্ন হবে। বাইরে থাকা অন্য account-এ native ownership transfer-এর জন্য Business বা Enterprise workspace লাগে।
- এই connector একজন app admin-এর জন্য একবারে একটি Lovable account ধরে। একসঙ্গে একাধিক account সংযোগ বা সেগুলোর credentials আলাদা করে রাখা হবে না; destination যাচাইয়ের সময় account বদলাতে হবে।
- Workspace owner/admin-কে আগে Workspace settings → App User Connectors-এ Lovable API OAuth client তৈরি করতে হবে, offline access চালু রাখতে হবে এবং redirect URI হিসেবে `https://connector-gateway.lovable.dev/api/v1/app-users/oauth2/callback` যোগ করতে হবে। এরপর project-এ client link করতে হবে।
- Lovable API plan/permission প্রত্যাখ্যান করলে আসল সীমাবদ্ধতা দেখানো হবে; কোনো নমুনা project বা মিথ্যা সফলতা দেখানো হবে না।

## প্রযুক্তিগত দিক
- বিদ্যমান admin-auth এবং server-side role যাচাই অক্ষত থাকবে; OAuth consent, project API call ও encrypted key storage কেবল Edge Functions-এ।
- কেবল additive database changes: encrypted app-user connection storage এবং admin-only transfer history, RLS/grants ও Realtime-সহ।
- যাচাই: focused tests, admin page-এর responsive browser check, OAuth/permission failure states, এবং বাস্তব destination project visibility না মিললে success না দেওয়া।