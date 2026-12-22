# यारो · Yaaro

फोटो, रील्स, स्टोरीज, फॉलो, चॅट आणि व्हॉइस/व्हिडिओ कॉल असलेलं सोशल ॲप. जुन्या "जीवलग" (HTML/CSS/JS + Supabase) ॲपचं नवीन स्टॅकमध्ये रूपांतर.
Photos, reels, stories, follow, chat and voice/video calls. The old "Jivlag" app (plain HTML/CSS/JS + Supabase) rebuilt on an advanced stack.

| भाग / Part | तंत्रज्ञान / Technology |
|---|---|
| `web/` | React 18 + Vite (PWA) |
| `mobile/` | React Native (Expo, development build) |
| `backend/` | Node.js, Express, Socket.IO, JWT |
| MySQL | users, follows, blocks, posts, reels, stories, comments, likes, saved, history, notifications, reports |
| MongoDB | chat messages, reactions, snaps, calls, presence |
| `shared/` | API client + translations used by both web and mobile |

## भाषा / Languages

मराठी, English आणि हिन्दी (`shared/i18n/`). भाषा लॉगिन स्क्रीनवर आणि प्रोफाईल मेनू → 🌐 भाषा मध्ये बदलता येते, आणि खात्यात सेव्ह होते.
Marathi, English and Hindi. Switch on the login screen or Profile menu → Language; it is saved on the account.

**नवीन भाषा जोडणे / Add a language:** `shared/i18n/en.js` कॉपी करा (उदा. `gu.js`), values भाषांतरित करा, `shared/i18n/index.js` मध्ये एक ओळ जोडा, आणि `backend/src/routes/users.js` मधल्या भाषा-यादीत code आहे हे पाहा (`gu, kn, ta, te, bn` आधीच स्वीकारले जातात). मग `node scripts/sync-shared.mjs`.

> भाषांतर मी लिहिलं आहे. प्रसिद्ध करण्यापूर्वी ते मूळ भाषिकाकडून तपासून घ्या. / The translations were written by an AI; have a native speaker review them before launch.

## नाव आणि लोगो / Name and logo

ॲपचं नाव **यारो (Yaaro)**. ते बदलायचं असेल तर: `shared/i18n/*.js` मधला `appName`, `web/index.html`, `web/public/manifest.webmanifest`, `mobile/app.json`. लोगो: `web/public/logo.svg` (PNG चिन्हं `web/public/icon-*.png` आणि `mobile/assets/`).

## सुरू करणे / Run it

### १. सोपा मार्ग: Docker (MySQL + MongoDB + API + वेबसाइट)
```bash
echo "JWT_SECRET=$(openssl rand -hex 32)" > .env
docker compose up --build        # API: http://localhost:4000   वेबसाइट / website: http://localhost:8080
```

### २. हाताने / Manually
MySQL 8 आणि MongoDB 6+ चालू असू द्या.
```bash
cd backend
cp .env.example .env             # DB पासवर्ड आणि JWT_SECRET भरा
npm install
npm run dev                      # टेबल्स आपोआप तयार होतात (किंवा: npm run db:init)
```
MySQL मध्ये युजर: `CREATE USER 'yaaro'@'%' IDENTIFIED BY 'yaaro_pass'; GRANT ALL ON yaaro.* TO 'yaaro'@'%';` (डेटाबेस आपोआप तयार होतो; त्यासाठी `CREATE` परवानगी लागते). टेबल्सचं SQL: `database/schema.sql`.

### ३. वेब / Web
```bash
cd web
cp .env.example .env             # VITE_API_URL=http://localhost:4000
npm install
npm run dev                      # http://localhost:5173
npm run build                    # production फाईल्स dist/ मध्ये
```

### ४. मोबाईल / Mobile
कॉल्ससाठी `react-native-webrtc` लागतो, म्हणून **Expo Go चालणार नाही**, development build लागतो.
```bash
cd mobile
cp .env.example .env             # EXPO_PUBLIC_API_URL=http://<तुमच्या कॉम्प्युटरचा LAN IP>:4000
npm install
npm run android                  # किंवा: npm run ios (Mac)
```

`web` आणि `mobile` चालवताना `npm run sync` आपोआप `shared/` ची कॉपी करतो. `shared/` मध्ये बदल केल्यास `node scripts/sync-shared.mjs` चालवा.

## जुन्या ॲपमधून काय बदललं / What changed from Jivlag

- **Supabase → तुमचा स्वतःचा Node + MySQL + MongoDB बॅकएंड.** लॉगिन JWT वर (ईमेल / युजरनेम / मोबाईल + पासवर्ड). पासवर्ड रीसेट ईमेल लिंकने (SMTP सेट केला नाही तर लिंक सर्व्हर लॉगमध्ये छापली जाते).
- **Cloudinary → सर्व्हरवर अपलोड** (`backend/uploads/`, `UPLOAD_DIR`). फाईल मर्यादा १०० MB. मोठ्या प्रमाणासाठी S3/CDN वापरा.
- **रिअलटाइम:** Supabase subscriptions ऐवजी Socket.IO (संदेश, टायपिंग, ऑनलाइन, अ‍ॅक्टिव्हिटी, कॉल सिग्नलिंग).
- **कॉल:** WebRTC तसंच. कठीण नेटवर्कसाठी `.env` मध्ये TURN सर्व्हर द्या.
- **सगळे जुने फीचर्स:** पोस्ट, रील्स, २४ तासांच्या स्टोरीज (जवळच्या मित्रांसाठी), कमेंट्स + उत्तरं + लाईक, हॅशटॅग, सेव्ह, इतिहास, फॉलो रिक्वेस्ट + खाजगी खाते, ब्लॉक, म्यूट, रिस्ट्रिक्ट, रिपोर्ट, चॅट (उत्तर, फॉरवर्ड, पिन, एडिट, डिलीट, ❤️, व्हॉइस, फाईल, एकदाच दिसणारा स्नॅप, स्ट्रीक, शोध, गॅलरी), थीम रंग, डार्क मोड, डेटा डाउनलोड, खाते निष्क्रिय करणे.
- **जुना डेटा (Supabase मधले युजर, पोस्ट, संदेश) आपोआप हलत नाही.** तो हवा असेल तर Supabase मधून export करून MySQL/MongoDB मध्ये import करावा लागेल (पासवर्ड हॅश Supabase चे आहेत, म्हणून युजरना पासवर्ड रीसेट करावा लागेल).

## सुरक्षा / Security

उत्पादनात / In production:

- `JWT_SECRET` लांब random ठेवा (`openssl rand -hex 32`); कमकुवत असेल तर API सुरू होत नाही. / A weak `JWT_SECRET` stops the API from starting.
- `CORS_ORIGIN`, `PUBLIC_URL`, `APP_URL` तुमच्या खऱ्या पत्त्यांवर सेट करा आणि HTTPS वापरा (Caddy / nginx / Cloudflare). / Set them to your real addresses and use HTTPS.
- MySQL आणि MongoDB चे पासवर्ड बदला (`MYSQL_PASSWORD`, `MYSQL_ROOT_PASSWORD`), आणि `backend/uploads/` चा बॅकअप ठेवा. / Change the database passwords and back up uploads.
- अपलोडला फक्त फोटो / व्हिडिओ / ऑडिओ / कागदपत्रांचे प्रकार चालतात (html, svg, exe इ. बंद). पोस्ट आणि मेसेजमध्ये फक्त तुमच्या सर्व्हरच्या `/uploads` च्या लिंक चालतात (CDN वापरत असाल तर `MEDIA_ORIGINS`). / Only photo, video, audio and document types can be uploaded; posts may only link to your own uploads.
- लॉगिन/नोंदणीला प्रति-IP मर्यादा, आणि प्रत्येक युजरला लिहिण्या/अपलोडवर मर्यादा आहे (`backend/src/lib/rateLimit.js`, एका सर्व्हरसाठी; अनेक सर्व्हर असतील तर Redis वापरा). / Rate limits are in memory, so for several API servers use Redis.
- पासवर्ड रीसेट केल्यावर जुन्या डिव्हाइसवरचे लॉगिन आपोआप बंद होतात. बॅन केलेला युजर लगेच बाहेर पडतो. / Resetting a password logs out old devices; banned users are cut off at once.

**कॉल्स आणि स्केल / Calls and scale:** कॉलचं सिग्नलिंग सर्व्हरच्या मेमरीत आहे, म्हणजे एकच API सर्व्हर चालवा. कठीण नेटवर्कवर कॉल लागण्यासाठी स्वतःचा TURN सर्व्हर द्या (`TURN_URL`, `TURN_USER`, `TURN_PASS`). / Call signalling lives in one server's memory, so run a single API instance, and add a TURN server for calls to work on strict networks.

## मॉडरेशन / Moderation

`backend/.env` मध्ये `ADMIN_USERNAMES=तुमचा_युजरनेम` द्या. मग (तुमच्या लॉगिनचा token घेऊन) / Set `ADMIN_USERNAMES`, then with your login token:

```bash
TOKEN=$(curl -s -X POST $API/api/auth/login -H 'Content-Type: application/json' -d '{"identifier":"admin","password":"..."}' | jq -r .token)
curl -H "Authorization: Bearer $TOKEN" $API/api/admin/reports                       # रिपोर्ट्स / reports
curl -X DELETE -H "Authorization: Bearer $TOKEN" $API/api/admin/posts/<postId>      # पोस्ट काढा / remove a post
curl -X DELETE -H "Authorization: Bearer $TOKEN" $API/api/admin/comments/<id>
curl -X DELETE -H "Authorization: Bearer $TOKEN" $API/api/admin/reports/<id>        # रिपोर्ट बंद करा / dismiss
curl -X POST -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' -d '{"banned":true}' $API/api/admin/users/<userId>/ban
```

## कायदेशीर / Legal

`web/public/terms.html` आणि `web/public/privacy.html` हे **नमुना (template)** आहेत. प्रसिद्ध करण्यापूर्वी त्यात तुमचं नाव, संपर्क ईमेल आणि तुमच्या देशातले नियम भरा, शक्य असल्यास वकिलाकडून तपासून घ्या. `LICENSE` मध्ये `[your name]` बदला (किंवा दुसरा लायसन्स निवडा). / The terms and privacy pages are templates: fill in your name, contact and local rules, and change `[your name]` in `LICENSE`.

## चाचण्या / Tests

```bash
cd backend && npm run dev          # एका टर्मिनलमध्ये (MySQL + MongoDB चालू असावेत)
cd backend && npm run test:smoke   # दुसऱ्यात: नोंदणी, फॉलो, पोस्ट, चॅट, स्नॅप, ब्लॉक, अपलोड, अ‍ॅडमिन, कॉल सिग्नलिंग
```
GitHub वर `.github/workflows/ci.yml` प्रत्येक push ला हीच चाचणी खऱ्या MySQL + MongoDB वर चालवते आणि वेब बिल्ड तपासते. / CI runs the same test on real MySQL + MongoDB for every push.

## स्थिती / Status

बॅकएंड चाचणी (94 तपासण्या) MySQL 8 वर चालवली; MongoDB च्या जागी त्याच्याशी सुसंगत FerretDB वापरला, म्हणून खऱ्या MongoDB वर पहिल्यांदा GitHub CI ने तपासावं. वेब ॲप बिल्ड होतं आणि lint मध्ये एकही error नाही. **मोबाईल ॲप (Expo) प्रत्यक्ष डिव्हाइसवर चालवून पाहिलेलं नाही**, आणि Docker compose ही इथे चालवलेलं नाही. पहिल्या रनला छोट्या चुका निघू शकतात.
Backend: 94 checks passed on MySQL 8 with FerretDB standing in for MongoDB (CI re-runs them on real MongoDB). The web app builds and lints clean. The mobile app and docker compose were not run on a device / here.

## नवीन फीचर्स / New features
- **Caption edit** — आपल्या पोस्ट/रील चं कॅप्शन बदला (✏️ बटण, फीड मध्ये). `PATCH /api/posts/:id`
- **Pin to profile** — प्रोफाइलवर जास्तीत जास्त 3 पोस्ट पिन करा (📌). `POST /api/posts/:id/pin`
- **Trending hashtags** — होम वर गेल्या ७ दिवसांचे टॉप हॅशटॅग. `GET /api/trending`
- **@mentions** — कॅप्शन/कमेंट मध्ये `@username` लिहिलं की क्लिक करता येतं आणि समोरच्याला नोटिफिकेशन जातं.

जुन्या डेटाबेसवर बॅकएंड सुरू होताना आपोआप आवश्यक बदल (`pinned_at` कॉलम, `mention` नोटिफिकेशन टाइप) होतात.
