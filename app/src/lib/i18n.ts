import type { Issue } from './api';

export type Lang = 'hi' | 'en';

const strings = {
  appName: { hi: 'गगनांचल', en: 'Gagananchal' },
  tagline: { hi: 'साहित्य, कला एवं संस्कृति का संगम', en: 'Literature, art and culture' },
  taglineOrg: { hi: '(भारतीय सांस्कृतिक संबंध परिषद् की हिन्दी पत्रिका)', en: '(The Hindi journal of the Indian Council for Cultural Relations)' },
  publisher: { hi: 'भारतीय सांस्कृतिक संबंध परिषद', en: 'Indian Council for Cultural Relations' },
  latest: { hi: 'नवीनतम अंक', en: 'Latest issue' },
  readNow: { hi: 'पढ़ें', en: 'Read now' },
  continueReading: { hi: 'पढ़ना जारी रखें', en: 'Continue reading' },
  previousIssues: { hi: 'पूर्ववर्ती अंक', en: 'Previous issues' },
  search: { hi: 'अंक खोजें', en: 'Search issues' },
  year: { hi: 'वर्ष', en: 'Year' },
  volume: { hi: 'खंड', en: 'Vol.' },
  volumeFilter: { hi: 'खंड', en: 'Volume' },
  issuesCount: { hi: 'अंक', en: 'issues' },
  backHome: { hi: 'मुख्य पृष्ठ पर वापस', en: 'Back to home page' },
  issue: { hi: 'अंक', en: 'Issue' },
  special: { hi: 'विशेषांक', en: 'Special issue' },
  clear: { hi: 'हटाएँ', en: 'Clear' },
  noResults: { hi: 'इन फ़िल्टर से कोई अंक नहीं मिला', en: 'No issues match these filters' },
  offline: { hi: 'इंटरनेट नहीं है — सहेजे गए अंक दिख रहे हैं', en: 'Offline — showing saved issues' },
  loadError: { hi: 'अंक लोड नहीं हो सके', en: 'Could not load issues' },
  retry: { hi: 'फिर कोशिश करें', en: 'Try again' },
  page: { hi: 'पृष्ठ', en: 'Page' },
  pages: { hi: 'पृष्ठ', en: 'pages' },
  of: { hi: '/', en: 'of' },
  allPages: { hi: 'सभी पृष्ठ', en: 'All pages' },
  bookmarks: { hi: 'बुकमार्क', en: 'Bookmarks' },
  noBookmarks: { hi: 'अभी कोई बुकमार्क नहीं। पढ़ते समय 🔖 दबाएँ।', en: 'No bookmarks yet. Tap 🔖 while reading.' },
  bookmarkAdded: { hi: 'बुकमार्क जोड़ा गया', en: 'Bookmark added' },
  bookmarkRemoved: { hi: 'बुकमार्क हटाया गया', en: 'Bookmark removed' },
  remove: { hi: 'हटाएँ', en: 'Remove' },
  settings: { hi: 'सेटिंग्स', en: 'Settings' },
  theme: { hi: 'रूप-रंग', en: 'Look' },
  language: { hi: 'भाषा', en: 'Language' },
  notifications: { hi: 'सूचनाएँ', en: 'Notifications' },
  notificationsHint: { hi: 'नया अंक आने पर और रचनाएँ आमंत्रित होने पर सूचना पाएँ', en: 'Get notified about new issues and when entries open' },
  notificationsDenied: { hi: 'फ़ोन की सेटिंग्स में सूचनाएँ चालू करें', en: 'Turn on notifications in your phone settings' },
  about: { hi: 'जानकारी', en: 'About' },
  website: { hi: 'ICCR वेबसाइट पर गगनांचल', en: 'Gagananchal on the ICCR website' },
  contact: { hi: 'संपर्क', en: 'Contact' },
  privacy: { hi: 'गोपनीयता नीति', en: 'Privacy policy' },
  version: { hi: 'संस्करण', en: 'Version' },
  back: { hi: 'वापस', en: 'Back' },
  close: { hi: 'बंद करें', en: 'Close' },
  zoomIn: { hi: 'बड़ा करें', en: 'Zoom in' },
  zoomOut: { hi: 'छोटा करें', en: 'Zoom out' },
  openError: { hi: 'यह अंक नहीं खुल सका', en: 'Could not open this issue' },
  newBadge: { hi: 'नया', en: 'New' },
  // tabs and header
  tabHome: { hi: 'मुख्य', en: 'Home' },
  tabForm: { hi: 'रचना भेजें', en: 'Submit' },
  tabInstitutions: { hi: 'संस्थान', en: 'Institutions' },
  tabProfile: { hi: 'प्रोफ़ाइल', en: 'Profile' },
  openIccr: { hi: 'ICCR वेबसाइट खोलें', en: 'Open the ICCR website' },
  openMea: { hi: 'विदेश मंत्रालय की वेबसाइट खोलें', en: 'Open the Ministry of External Affairs website' },

  // login (Android)
  welcome: { hi: 'स्वागत है', en: 'Welcome' },
  loginIntro: { hi: 'आगे बढ़ने के लिए लॉग इन करें', en: 'Log in to continue' },
  continueGoogle: { hi: 'Google से जारी रखें', en: 'Continue with Google' },
  or: { hi: 'या', en: 'or' },
  mobileNumber: { hi: 'मोबाइल नंबर', en: 'Mobile number' },
  sendOtp: { hi: 'OTP भेजें', en: 'Send OTP' },
  enterOtp: { hi: 'OTP दर्ज करें', en: 'Enter OTP' },
  otpSentTo: { hi: 'OTP भेजा गया:', en: 'OTP sent to' },
  verify: { hi: 'पुष्टि करें', en: 'Verify' },
  resendOtp: { hi: 'OTP दोबारा भेजें', en: 'Resend OTP' },
  resendIn: { hi: 'दोबारा भेजें', en: 'Resend in' },
  seconds: { hi: 'सेकंड में', en: 's' },
  invalidMobile: { hi: 'सही 10 अंकों का मोबाइल नंबर लिखें (6, 7, 8 या 9 से शुरू)', en: 'Enter a valid 10-digit mobile number starting with 6, 7, 8 or 9' },
  invalidOtp: { hi: '6 अंकों का OTP लिखें', en: 'Enter the 6-digit OTP' },
  loginConsent: {
    hi: 'आगे बढ़कर आप ICCR की गोपनीयता नीति और इन नियमों से सहमत होते हैं: अपमानजनक, घृणा फैलाने वाली, अश्लील या गैरकानूनी सामग्री की अनुमति बिल्कुल नहीं है। ऐसी सामग्री हटा दी जाती है और भेजने वाले को रोक दिया जाता है। ICCR आपका नाम, ईमेल और शहर (इंटरनेट कनेक्शन से अनुमानित) रखता है।',
    en: 'By continuing you agree to the ICCR privacy policy and to these rules: abusive, hateful, sexual or unlawful content is not tolerated. It is removed and its sender is blocked. ICCR keeps your name, e-mail and city (estimated from your internet connection).',
  },
  noInternet: { hi: 'इंटरनेट से जुड़ नहीं सका। कनेक्शन जाँचकर फिर कोशिश करें।', en: 'Could not connect. Check your internet and try again.' },
  somethingWrong: { hi: 'कुछ गड़बड़ हुई। कृपया फिर कोशिश करें।', en: 'Something went wrong. Please try again.' },

  // location (Android)
  locationTitle: { hi: 'स्थान की अनुमति', en: 'Location access' },
  locationWhy: {
    hi: 'गगनांचल पढ़ने के लिए स्थान की अनुमति ज़रूरी है। ICCR जानना चाहता है कि उसके पाठक किस शहर और राज्य से हैं, ताकि हिंदी कार्यक्रम सही जगह पहुँच सकें।',
    en: 'Location access is needed to use Gagananchal. ICCR uses it to know which city and state its readers are from, so Hindi programmes reach the right places.',
  },
  locationWhat: {
    hi: 'आपका स्थान ऐप खोलने पर ही लिया जाता है (बैकग्राउंड में नहीं), और आपके खाते के साथ ICCR के पास रहता है। यह किसी और को नहीं दिया जाता।',
    en: 'Your location is read only while the app is open (never in the background) and is kept with your account by ICCR. It is not shared with anyone else.',
  },
  allowLocation: { hi: 'स्थान की अनुमति दें', en: 'Allow location' },
  locationBlocked: {
    hi: 'आपने स्थान की अनुमति बंद कर दी है। फ़ोन की सेटिंग्स में गगनांचल → अनुमतियाँ → स्थान → "ऐप उपयोग करते समय" चुनें।',
    en: 'Location is turned off for Gagananchal. In phone Settings choose Gagananchal → Permissions → Location → "Allow only while using the app".',
  },
  openSettings: { hi: 'सेटिंग्स खोलें', en: 'Open settings' },
  locationOff: { hi: 'फ़ोन का स्थान (GPS) बंद है। कृपया इसे चालू करें।', en: "Your phone's location (GPS) is off. Please turn it on." },
  turnOnLocation: { hi: 'स्थान चालू करें', en: 'Turn on location' },
  logoutInstead: { hi: 'दूसरे खाते से लॉग इन करें', en: 'Log in with another account' },

  // profile
  account: { hi: 'खाता', en: 'Account' },
  loggedInWith: { hi: 'लॉग इन:', en: 'Logged in with' },
  google: { hi: 'Google', en: 'Google' },
  mobileOtp: { hi: 'मोबाइल', en: 'mobile number' },
  yourName: { hi: 'आपका नाम', en: 'Your name' },
  addName: { hi: 'अपना नाम जोड़ें', en: 'Add your name' },
  edit: { hi: 'बदलें', en: 'Edit' },
  save: { hi: 'सहेजें', en: 'Save' },
  cancel: { hi: 'रद्द करें', en: 'Cancel' },
  yourLocation: { hi: 'आपका स्थान', en: 'Your location' },
  logout: { hi: 'लॉग आउट', en: 'Log out' },
  logoutConfirm: { hi: 'क्या आप लॉग आउट करना चाहते हैं?', en: 'Log out of Gagananchal?' },
  deleteAccount: { hi: 'मेरा खाता हटाएँ', en: 'Delete my account' },
  deleteConfirmTitle: { hi: 'खाता हटाएँ?', en: 'Delete your account?' },
  deleteConfirm: {
    hi: 'आपका नाम, ईमेल/मोबाइल, स्थान, पसंद, टिप्पणियाँ और प्रतिक्रियाएँ ICCR के सर्वर से स्थायी रूप से हटा दी जाएँगी। भेजी गई रचनाएँ ICCR के पास रहेंगी। इसे वापस नहीं किया जा सकता।',
    en: 'Your name, e-mail/mobile number, location, likes, comments and feedback will be permanently removed from ICCR’s server. Entries you sent stay with ICCR. This cannot be undone.',
  },
  delete: { hi: 'हटाएँ', en: 'Delete' },
  accountDeleted: { hi: 'आपका खाता हटा दिया गया', en: 'Your account has been deleted' },
  noLoginIos: { hi: 'पढ़ने के लिए खाते की ज़रूरत नहीं है। पसंद करने, टिप्पणी करने या रचना भेजने के लिए लॉग इन करें।', en: 'No account is needed to read. Log in to like, comment or send your writing.' },
  readerSettings: { hi: 'पढ़ने की सेटिंग्स', en: 'Reading settings' },
  iccrWebsite: { hi: 'ICCR वेबसाइट', en: 'ICCR website' },
  meaWebsite: { hi: 'विदेश मंत्रालय वेबसाइट', en: 'Ministry of External Affairs website' },
  accountDeletionPage: { hi: 'खाता हटाने की जानकारी', en: 'How to delete your account' },

  // institutions
  institutionsTitle: { hi: 'हिंदी संस्थान', en: 'Hindi institutions' },
  institutionsIntro: { hi: 'हिंदी शिक्षण और शोध से जुड़े संस्थान', en: 'Institutions for Hindi teaching and research' },
  searchInstitutions: { hi: 'नाम, शहर या देश खोजें', en: 'Search name, city or country' },
  all: { hi: 'सभी', en: 'All' },
  noInstitutions: { hi: 'सूची जल्द ही जोड़ी जाएगी।', en: 'The list will be added soon.' },
  noInstitutionsMatch: { hi: 'कोई संस्थान नहीं मिला', en: 'No institutions found' },
  websiteBtn: { hi: 'वेबसाइट', en: 'Website' },
  emailBtn: { hi: 'ईमेल', en: 'E-mail' },
  callBtn: { hi: 'फ़ोन', en: 'Call' },
  mapBtn: { hi: 'नक्शा', en: 'Map' },
  showMore: { hi: 'और पढ़ें', en: 'Read more' },
  showLess: { hi: 'कम दिखाएँ', en: 'Show less' },
  institutionsLoadError: { hi: 'संस्थानों की सूची लोड नहीं हो सकी', en: 'Could not load the institutions' },
  // form (Hindi scholars' information form)
  formTitle: { hi: 'सूचना प्रपत्र', en: 'Information form' },
  formIntro: {
    hi: 'हिंदी विद्वान, लेखक और पाठक अपनी जानकारी और रचनाएँ गगनांचल टीम को भेजें।',
    en: 'Hindi scholars, writers and readers can send their details and work to the Gagananchal team.',
  },
  stepEmail: { hi: 'ईमेल सत्यापन', en: 'Verify e-mail' },
  stepForm: { hi: 'फ़ॉर्म भरें', en: 'Fill the form' },
  stepDone: { hi: 'पंजीकरण संख्या', en: 'Registration ID' },
  email: { hi: 'ईमेल पता', en: 'E-mail address' },
  emailHint: { hi: 'इस पते पर OTP भेजा जाएगा', en: 'An OTP will be sent to this address' },
  invalidEmail: { hi: 'सही ईमेल पता लिखें, जैसे name@example.com', en: 'Enter a valid e-mail address, e.g. name@example.com' },
  captchaLabel: { hi: 'चित्र में दिखे अक्षर लिखें', en: 'Type the characters in the picture' },
  captchaHint: { hi: 'अक्षर और अंक; छोटे या बड़े दोनों चलेंगे', en: 'Letters and numbers; capital or small both work' },
  newPicture: { hi: 'नया चित्र', en: 'New picture' },
  enterCaptcha: { hi: 'चित्र के अक्षर लिखें', en: 'Type the characters from the picture' },
  emailOtpSent: { hi: 'OTP इस ईमेल पर भेजा गया:', en: 'An OTP was sent to' },
  checkSpam: { hi: 'इनबॉक्स और स्पैम/जंक फ़ोल्डर देखें।', en: 'Check your inbox and the spam/junk folder.' },
  verifyEmail: { hi: 'ईमेल की पुष्टि करें', en: 'Verify e-mail' },
  changeEmail: { hi: 'दूसरा ईमेल', en: 'Different e-mail' },
  emailVerified: { hi: 'OTP से सत्यापित', en: 'Verified by OTP' },
  required: { hi: 'आवश्यक', en: 'required' },
  optional: { hi: 'वैकल्पिक', en: 'optional' },
  fullName: { hi: 'नाम', en: 'Name' },
  fullNameHint: { hi: 'पूरा नाम, जैसा आप रिकॉर्ड में चाहते हैं', en: 'Full name as you want it on record' },
  enterName: { hi: 'अपना नाम लिखें (2 से 100 अक्षर)', en: 'Enter your name (2 to 100 characters)' },
  country: { hi: 'देश', en: 'Country' },
  searchCountry: { hi: 'देश खोजें', en: 'Search country' },
  mobileWithCode: { hi: 'मोबाइल नंबर', en: 'Mobile number' },
  mobileFormHint: { hi: 'केवल अंक, देश कोड के बिना', en: 'Digits only, without the country code' },
  mobileLength: { hi: 'इस देश के लिए सही मोबाइल नंबर लिखें', en: 'Enter a valid mobile number for this country' },
  profession: { hi: 'व्यवसाय', en: 'Profession' },
  chooseProfession: { hi: 'व्यवसाय चुनें', en: 'Choose your profession' },
  otherProfession: { hi: 'अन्य (कृपया लिखें)', en: 'Other (please specify)' },
  writeProfession: { hi: 'अपना व्यवसाय लिखें', en: 'Please write your profession' },
  attachments: { hi: 'संलग्नक', en: 'Attachments' },
  attachHint: { hi: 'PDF, JPG या PNG; हर फ़ाइल अधिकतम', en: 'PDF, JPG or PNG; each file up to' },
  attachUpTo: { hi: 'फ़ाइलें तक', en: 'files at most' },
  noPasswordPdf: { hi: 'पासवर्ड वाली PDF स्वीकार नहीं है।', en: 'Password-protected PDFs are not accepted.' },
  addFile: { hi: 'फ़ाइल जोड़ें', en: 'Add a file' },
  fileTooBig: { hi: 'फ़ाइल बहुत बड़ी है। अधिकतम:', en: 'This file is too large. Largest allowed:' },
  fileWrongType: { hi: 'केवल PDF, JPG, JPEG या PNG फ़ाइलें', en: 'Only PDF, JPG, JPEG or PNG files' },
  fileDuplicate: { hi: 'यह फ़ाइल पहले से जुड़ी है', en: 'This file is already attached' },
  attachRequired: { hi: 'कम से कम एक दस्तावेज़ जोड़ें', en: 'Please attach at least one document' },
  remarks: { hi: 'टिप्पणी', en: 'Remarks' },
  remarksHint: { hi: 'कोई अतिरिक्त जानकारी', en: 'Any additional information' },
  classification: { hi: 'वर्गीकरण', en: 'Classification' },
  chooseClassification: { hi: 'वर्गीकरण चुनें', en: 'Choose a classification' },
  declaration: {
    hi: 'मैं घोषणा करता/करती हूँ कि ऊपर दी गई जानकारी और संलग्न दस्तावेज़ मेरी जानकारी के अनुसार सत्य और सही हैं।',
    en: 'I declare that the information given above and the documents attached are true and correct to the best of my knowledge.',
  },
  confirmDeclaration: { hi: 'कृपया घोषणा की पुष्टि करें', en: 'Please confirm the declaration' },
  submit: { hi: 'जमा करें', en: 'Submit' },
  submitting: { hi: 'जमा हो रहा है…', en: 'Submitting…' },
  fixErrors: { hi: 'लाल रंग में दिखाई गई बातें ठीक करें', en: 'Please correct the items marked in red' },
  submittedTitle: { hi: 'धन्यवाद! आपकी जानकारी जमा हो गई है।', en: 'Thank you, your information has been submitted.' },
  keepRegId: { hi: 'आगे ICCR से संपर्क के लिए यह पंजीकरण संख्या सँभाल कर रखें।', en: 'Please keep this Registration ID for any communication with ICCR.' },
  ackSent: { hi: 'पावती इस ईमेल पर भी भेजी गई है:', en: 'An acknowledgement was also e-mailed to' },
  share: { hi: 'साझा करें', en: 'Share' },
  submittedOn: { hi: 'जमा करने की तारीख', en: 'Submitted on' },
  files: { hi: 'फ़ाइलें', en: 'Files' },
  alreadySubmitted: { hi: 'पहले ही जमा किया जा चुका है', en: 'Already submitted' },
  lastSubmission: { hi: 'आपकी पिछली प्रविष्टि', en: 'Your earlier submission' },
  formClosed: { hi: 'अभी प्रविष्टियाँ बंद हैं', en: 'Submissions are closed' },
  startAgain: { hi: 'फिर से शुरू करें', en: 'Start again' },
  verificationValid: { hi: 'ईमेल सत्यापन इतने मिनट तक मान्य है:', en: 'The e-mail verification is valid for minutes:' },
  select: { hi: 'चुनें', en: 'Select' },
  // login (both phones)
  login: { hi: 'लॉग इन', en: 'Log in' },
  loginToInteract: { hi: 'पसंद करने, टिप्पणी करने और रचना भेजने के लिए लॉग इन करें', en: 'Log in to like, comment and send your writing' },
  emailOtp: { hi: 'ईमेल OTP', en: 'E-mail OTP' },
  // entries (articles and poems)
  entryTitle: { hi: 'लेख या कविता भेजें', en: 'Send an article or poem' },
  entryIntro: { hi: 'गगनांचल के लिए अपनी मौलिक रचना भेजें।', en: 'Send your original writing to Gagananchal.' },
  byIssue: { hi: 'अंक के अनुसार', en: 'For an issue' },
  byIssueHint: { hi: 'जिस अंक के लिए भेजना है, उसके महीने चुनें', en: 'Choose the months of the issue' },
  byTopic: { hi: 'विषय के अनुसार', en: 'On a topic' },
  byTopicHint: { hi: 'दिए गए विषय पर लिखें', en: 'Write on a given topic' },
  open: { hi: 'खुला है', en: 'Open' },
  notOpenNow: { hi: 'अभी बंद है', en: 'Closed right now' },
  submitOff: { hi: 'अभी यहाँ कोई फ़ॉर्म खुला नहीं है। कृपया बाद में देखें।', en: 'No form is open here right now. Please check again later.' },
  scholarIntro: { hi: 'हिंदी विद्वान और लेखक अपनी जानकारी दर्ज करें', en: 'Hindi scholars and writers can register their details' },
  entriesOpen: { hi: 'रचनाएँ आमंत्रित हैं', en: 'Entries are open' },
  entriesClosed: { hi: 'अभी रचनाएँ आमंत्रित नहीं हैं। शुरू होने पर आपको सूचना मिलेगी।', en: 'Entries are closed right now. You will be notified when they open.' },
  topicsCount: { hi: 'विषय', en: 'topics' },
  general: { hi: 'हिन्दी साहित्य / कला / संस्कृति आलेख एवं कविताएँ', en: 'Hindi literature / art / culture: articles and poems' },
  generalHint: { hi: 'अंक या विषय चुने बिना भेजें', en: 'Send without choosing an issue or topic' },
  wordLimit: { hi: 'शब्द सीमा', en: 'Word limit' },
  minWords: { hi: 'न्यूनतम', en: 'at least' },
  maxWords: { hi: 'अधिकतम', en: 'at most' },
  words: { hi: 'शब्द', en: 'words' },
  font: { hi: 'फ़ॉन्ट', en: 'Font' },
  fontName: { hi: 'Mangal (हिन्दी)', en: 'Mangal (Hindi)' },
  wordsOutside: { hi: 'लेख की शब्द सीमा का ध्यान रखें:', en: 'Please keep to the word limit for articles:' },
  loginToSend: { hi: 'लॉग इन करके रचना भेजें', en: 'Log in to send your entry' },
  mySubmissions: { hi: 'मेरी प्रविष्टियाँ', en: 'My submissions' },
  nothingSent: { hi: 'आपने अभी यहाँ कुछ नहीं भेजा है', en: 'You have not sent anything here yet' },
  viewDetails: { hi: 'विवरण देखें', en: 'View details' },
  hideDetails: { hi: 'विवरण छिपाएँ', en: 'Hide details' },
  attachedFile: { hi: 'संलग्न फ़ाइल', en: 'Attached file' },
  // feedback on an issue
  feedback: { hi: 'प्रतिक्रिया', en: 'Feedback' },
  feedbackTitle: { hi: 'प्रतिक्रिया एवं सुझाव', en: 'Feedback and suggestions' },
  feedbackHeading: { hi: 'गगनांचल पत्रिका पर प्रतिक्रिया एवं सुझाव', en: 'Feedback and suggestions on Gagananchal' },
  feedbackIntro: { hi: 'पिछले तीन अंकों में से किसी एक पर अपनी राय और सुझाव भेजें।', en: 'Share your views and suggestions on any of the last three issues.' },
  feedbackIssue: { hi: 'किस अंक पर', en: 'Which issue' },
  noFeedbackIssues: { hi: 'अभी कोई अंक उपलब्ध नहीं है', en: 'No issue is available right now' },
  feedbackText: { hi: 'आपकी प्रतिक्रिया एवं सुझाव', en: 'Your feedback and suggestions' },
  enterFeedback: { hi: 'अपनी प्रतिक्रिया लिखें', en: 'Please write your feedback' },
  feedbackSent: { hi: 'धन्यवाद! आपकी प्रतिक्रिया मिल गई है।', en: 'Thank you, we have received your feedback.' },
  reference: { hi: 'संदर्भ संख्या', en: 'Reference number' },
  loginAddress: { hi: 'आपके लॉग इन का सत्यापित ईमेल', en: 'The verified e-mail address you logged in with' },
  period: { hi: 'किस अंक के लिए', en: 'For the issue' },
  choosePeriod: { hi: 'अंक चुनें', en: 'Choose an issue' },
  topic: { hi: 'विषय', en: 'Topic' },
  chooseTopic: { hi: 'विषय चुनें', en: 'Choose a topic' },
  entryKind: { hi: 'रचना का प्रकार', en: 'Type' },
  article: { hi: 'लेख', en: 'Article' },
  poem: { hi: 'कविता', en: 'Poem' },
  entryNameHint: { hi: 'जैसा आप प्रकाशन में चाहते हैं', en: 'As it should appear in print' },
  articleText: { hi: 'लेख यहाँ लिखें', en: 'Write your article' },
  poemText: { hi: 'कविता यहाँ लिखें', en: 'Write your poem' },
  textOrFile: { hi: 'अपनी रचना लिखें या फ़ाइल जोड़ें', en: 'Write your entry or attach a file' },
  textOrFileHint: { hi: 'यहाँ लिखें, या नीचे फ़ाइल जोड़ें', en: 'Write here, or attach a file below' },
  entryFileType: { hi: 'PDF, Word, JPG या PNG', en: 'PDF, Word, JPG or PNG' },
  fileMax: { hi: 'अधिकतम', en: 'up to' },
  originalWork: { hi: 'यह मेरी अपनी मौलिक रचना है, और मैं ICCR को इसे गगनांचल में प्रकाशित करने की अनुमति देता/देती हूँ।', en: 'This is my own original work, and I allow ICCR to publish it in Gagananchal.' },
  confirmOriginal: { hi: 'कृपया पुष्टि करें कि रचना आपकी अपनी है', en: 'Please confirm that this is your own work' },
  entrySent: { hi: 'धन्यवाद! आपकी रचना मिल गई है।', en: 'Thank you, we have received your entry.' },
  sendAnother: { hi: 'एक और रचना भेजें', en: 'Send another entry' },
  // likes and comments
  like: { hi: 'पसंद करें', en: 'Like' },
  liked: { hi: 'पसंद किया', en: 'Liked' },
  comment: { hi: 'टिप्पणी', en: 'Comment' },
  comments: { hi: 'टिप्पणियाँ', en: 'Comments' },
  noComments: { hi: 'अभी कोई टिप्पणी नहीं है', en: 'No comments yet' },
  writeComment: { hi: 'अपनी टिप्पणी लिखें', en: 'Write a comment' },
  commentRules: { hi: 'शिष्ट भाषा लिखें। अभद्र टिप्पणियाँ हटा दी जाती हैं और ऐसे पाठकों को रोक दिया जाता है।', en: 'Be polite. Abusive comments are removed and their writers are blocked.' },
  commentNotAllowed: { hi: 'यह टिप्पणी नहीं भेजी जा सकती। अभद्र शब्द और लिंक की अनुमति नहीं है।', en: 'This comment cannot be posted. Abusive words and links are not allowed.' },
  post: { hi: 'भेजें', en: 'Post' },
  loginToComment: { hi: 'टिप्पणी के लिए लॉग इन करें', en: 'Log in to comment' },
  reader: { hi: 'पाठक', en: 'Reader' },
  deleteComment: { hi: 'टिप्पणी हटाएँ', en: 'Delete comment' },
  report: { hi: 'शिकायत', en: 'Report' },
  reportOrBlock: { hi: 'शिकायत करें या रोकें', en: 'Report or block' },
  report_abuse: { hi: 'अपमानजनक', en: 'abusive' },
  report_hate: { hi: 'घृणा फैलाने वाली', en: 'hateful' },
  report_sexual: { hi: 'अश्लील', en: 'sexual' },
  report_spam: { hi: 'स्पैम', en: 'spam' },
  report_other: { hi: 'अन्य कारण', en: 'another reason' },
  blockReader: { hi: 'इस पाठक की टिप्पणियाँ न दिखाएँ', en: "Block this reader's comments" },
  readerBlocked: { hi: 'इस पाठक की टिप्पणियाँ अब नहीं दिखेंगी', en: "You will no longer see this reader's comments" },
  reportThanks: { hi: 'धन्यवाद। ICCR इस टिप्पणी की जाँच करेगा।', en: 'Thank you. ICCR will review this comment.' },
  blockedReaders: { hi: 'रोके गए पाठक', en: 'Blocked readers' },
  noBlocked: { hi: 'आपने किसी को नहीं रोका है', en: 'You have not blocked anyone' },
  unblock: { hi: 'फिर दिखाएँ', en: 'Unblock' },
  // Smriti Ke Sandarbh Se
  smritiEntry: { hi: 'रचना', en: 'entry' },
  smritiEntries: { hi: 'रचनाएँ', en: 'entries' },
  smritiPage: { hi: 'पृष्ठ', en: 'page' },
  smritiPages: { hi: 'पृष्ठ', en: 'pages' },
  smritiRead: { hi: 'पढ़ें', en: 'Read' },
  smritiEmpty: { hi: 'इस श्रेणी में अभी कोई रचना नहीं है।', en: 'There are no entries in this category.' },
} as const;

export type StringKey = keyof typeof strings;

export function t(lang: Lang, key: StringKey): string {
  return strings[key][lang];
}

const MONTHS_HI: Record<string, string> = {
  january: 'जनवरी', february: 'फ़रवरी', march: 'मार्च', april: 'अप्रैल', may: 'मई', june: 'जून',
  july: 'जुलाई', august: 'अगस्त', september: 'सितंबर', october: 'अक्टूबर', november: 'नवंबर', december: 'दिसंबर',
};

const MONTH_NAMES = {
  hi: ['जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
};

/** "2027-04-15" or a full timestamp → "15 अप्रैल 2027". A plain date is never shifted by the phone's time zone. */
export function formatDate(value: string, lang: Lang): string {
  const plain = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  const d = plain ? new Date(Number(plain[1]), Number(plain[2]) - 1, Number(plain[3])) : new Date(value);
  return Number.isNaN(d.getTime()) ? '' : `${d.getDate()} ${MONTH_NAMES[lang][d.getMonth()]} ${d.getFullYear()}`;
}

/** "March-June" → "मार्च–जून" (Hindi) or "March–June" (English). "November 2021-February 2022" keeps its years. */
export function formatPeriod(period: string | null, lang: Lang): string {
  if (!period) return '';
  return period
    .split(/\s*[-–]\s*/)
    .map((part) => (lang === 'hi' ? part.replace(/[a-z]+/gi, (m) => MONTHS_HI[m.toLowerCase()] ?? m) : part))
    .join('–');
}

/** Main line shown under a cover, e.g. "मार्च–जून 2026". */
export function issueHeading(issue: Issue, lang: Lang): string {
  if (issue.section) return smritiText(issue, lang).heading;
  if (lang === 'hi' && issue.title_hi) return issue.title_hi;
  const period = formatPeriod(issue.period, lang);
  if (period) return /\d{4}/.test(period) ? period : `${period} ${issue.year ?? ''}`.trim();
  if (issue.is_special) return `${t(lang, 'special')}${issue.year ? ' ' + issue.year : ''}`;
  return issue.title.replace(/^ICCR issues\s*/i, '').replace(/\s*Gagananchal\s*/i, ' ').trim() || issue.title;
}

/**
 * What to show for a Smriti entry. Entries without a title of their own are saved with the country as the title,
 * so there the author is the heading; an entry with a real title keeps it and names the author below.
 */
export function smritiText(issue: Issue, lang: Lang): { heading: string; author: string; country: string; source: string } {
  const title = (lang === 'hi' && issue.title_hi) || issue.title;
  const author = (lang === 'hi' ? issue.author_hi || issue.author : issue.author) || '';
  const country = (lang === 'hi' ? issue.country_hi || issue.country : issue.country) || '';
  const titleIsCountry = !!country && (issue.title === issue.country || title === country);
  const useAuthor = titleIsCountry && !!author;
  return {
    heading: useAuthor ? author : title,
    author: useAuthor ? '' : author,
    country,
    source: [issue.source_title, issue.year].filter(Boolean).join(', '),
  };
}

/** Second line, e.g. "खंड 49 · अंक 2-3". */
export function issueSubheading(issue: Issue, lang: Lang): string {
  if (issue.section) {
    const { heading, author, country, source } = smritiText(issue, lang);
    return [author, country === heading ? '' : country, source].filter(Boolean).join(' · ');
  }
  const parts: string[] = [];
  if (issue.volume) parts.push(`${t(lang, 'volume')} ${issue.volume}`);
  if (issue.issue_no) parts.push(`${t(lang, 'issue')} ${issue.issue_no}`);
  if (issue.is_special && (issue.period || parts.length)) parts.push(t(lang, 'special'));
  return parts.join(' · ');
}
