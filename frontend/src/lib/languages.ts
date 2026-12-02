import type { LanguageInfo } from "@/types";

export const DEFAULT_LANGUAGES: LanguageInfo[] = [
  { code: "en", name: "English", native_name: "English", speech_locale: "en-IN", script_name: "Latin", sample_greeting: "Good morning, students!" },
  { code: "es", name: "Spanish", native_name: "Español", speech_locale: "es-ES", script_name: "Latin", sample_greeting: "¡Buenos días, estudiantes!" },
  { code: "fr", name: "French", native_name: "Français", speech_locale: "fr-FR", script_name: "Latin", sample_greeting: "Bonjour, les élèves !" },
  { code: "de", name: "German", native_name: "Deutsch", speech_locale: "de-DE", script_name: "Latin", sample_greeting: "Guten Morgen, Kinder!" },
  { code: "pt", name: "Portuguese", native_name: "Português", speech_locale: "pt-BR", script_name: "Latin", sample_greeting: "Bom dia, alunos!" },
  { code: "it", name: "Italian", native_name: "Italiano", speech_locale: "it-IT", script_name: "Latin", sample_greeting: "Buongiorno, studenti!" },
  { code: "te", name: "Telugu", native_name: "తెలుగు", speech_locale: "te-IN", script_name: "Telugu", sample_greeting: "శుభోదయం పిల్లలూ!" },
  { code: "hi", name: "Hindi", native_name: "हिन्दी", speech_locale: "hi-IN", script_name: "Devanagari", sample_greeting: "सुप्रभात बच्चों!" },
  { code: "pa", name: "Punjabi", native_name: "ਪੰਜਾਬੀ", speech_locale: "pa-IN", script_name: "Gurmukhi", sample_greeting: "ਸ਼ੁਭ ਸਵੇਰ ਬੱਚਿਓ!" },
  { code: "ta", name: "Tamil", native_name: "தமிழ்", speech_locale: "ta-IN", script_name: "Tamil", sample_greeting: "காலை வணக்கம் மாணவர்களே!" },
  { code: "kn", name: "Kannada", native_name: "ಕನ್ನಡ", speech_locale: "kn-IN", script_name: "Kannada", sample_greeting: "ಶುಭೋದಯ ಮಕ್ಕಳೇ!" },
  { code: "ml", name: "Malayalam", native_name: "മലയാളം", speech_locale: "ml-IN", script_name: "Malayalam", sample_greeting: "സുപ്രഭാതം കുട്ടികളേ!" },
  { code: "bn", name: "Bengali", native_name: "বাংলা", speech_locale: "bn-IN", script_name: "Bengali", sample_greeting: "সুপ্রভাত ছাত্রছাত্রীরা!" },
  { code: "mr", name: "Marathi", native_name: "मराठी", speech_locale: "mr-IN", script_name: "Devanagari", sample_greeting: "सुप्रभात मुलांनो!" },
  { code: "gu", name: "Gujarati", native_name: "ગુજરાતી", speech_locale: "gu-IN", script_name: "Gujarati", sample_greeting: "શુભ સવાર, વિદ્યાર્થીઓ!" },
  { code: "ur", name: "Urdu", native_name: "اردو", speech_locale: "ur-PK", script_name: "Arabic", sample_greeting: "صبح بخیر، طلبہ!" },
  { code: "ar", name: "Arabic", native_name: "العربية", speech_locale: "ar-SA", script_name: "Arabic", sample_greeting: "صباح الخير يا طلاب!" },
  { code: "zh", name: "Chinese", native_name: "中文", speech_locale: "zh-CN", script_name: "Han", sample_greeting: "同学们，早上好！" },
  { code: "ja", name: "Japanese", native_name: "日本語", speech_locale: "ja-JP", script_name: "Japanese", sample_greeting: "みなさん、おはようございます！" },
  { code: "ko", name: "Korean", native_name: "한국어", speech_locale: "ko-KR", script_name: "Hangul", sample_greeting: "안녕하세요, 학생 여러분!" },
  { code: "ru", name: "Russian", native_name: "Русский", speech_locale: "ru-RU", script_name: "Cyrillic", sample_greeting: "Доброе утро, ученики!" },
];

export function getLanguageDisplay(code: string, list: LanguageInfo[] = DEFAULT_LANGUAGES): string {
  const found = list.find((l) => l.code === code);
  return found ? `${found.name} (${found.native_name})` : code.toUpperCase();
}

export function getSpeechLocale(code: string, list: LanguageInfo[] = DEFAULT_LANGUAGES): string {
  return list.find((l) => l.code === code)?.speech_locale || "en-IN";
}
