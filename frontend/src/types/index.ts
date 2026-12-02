export type QualityStatusBadge = "GREEN" | "YELLOW" | "RED" | "UNAVAILABLE";

export interface LanguageInfo {
  code: string;
  name: string;
  native_name: string;
  speech_locale: string;
  script_name: string;
  sample_greeting: string;
}

export interface User {
  id: string;
  email: string;
  full_name: string;
  role: "teacher" | "admin";
  school_name: string;
  preferred_language: string;
  created_at: string;
}

export interface SentenceResult {
  id: string | null;
  sentence_index: number;
  source_sentence: string;
  raw_translated_sentence: string;
  final_translated_sentence: string;
  target_script_valid: boolean;
  length_ratio: number;
  numeric_match: boolean;
  confidence_score: number | null;
  quality_score: number | null;
  status_badge: QualityStatusBadge;
  is_flagged: boolean;
  uncertainty_reason: string;
  review_status: "pending" | "approved" | "edited";
}

export interface QualityAssessment {
  assessment_available: boolean;
  unavailable_reason: string | null;
  overall_quality_score: number | null;
  model_confidence_score: number | null;
  consistency_score: number | null;
  language_detection_score: number | null;
  status_badge: QualityStatusBadge;
  status_summary: string;
  flagged_sentence_count: number;
  total_sentence_count: number;
  ambiguous_expressions: Array<{ term: string; explanation: string }>;
  signals: Record<string, string | number | boolean | null>;
  human_review_status: "not_required" | "pending" | "completed";
}

export interface TranslationRecord {
  id: string | null;
  source_text: string;
  normalized_text: string;
  translated_text: string;
  detected_source_language: string;
  source_language: string;
  target_language: string;
  provider_name: string;
  provider_mode: "live" | "demo";
  demo_notice: string | null;
  pipeline_version: string;
  input_type: "text" | "speech";
  quality: QualityAssessment;
  sentences: SentenceResult[];
  created_at: string | null;
}

export interface Classroom {
  id: string;
  teacher_id: string;
  name: string;
  grade_level: string;
  subject: string;
  teaching_language: string;
  target_language: string;
  description: string;
  lesson_count: number;
  created_at: string;
}

export interface Lesson {
  id: string;
  classroom_id: string | null;
  teacher_id: string;
  title: string;
  description: string;
  source_language: string;
  target_language: string;
  source_text: string;
  translated_text: string;
  status: "draft" | "in_review" | "approved";
  latest_translation_id: string | null;
  quality_badge: QualityStatusBadge | null;
  quality_score: number | null;
  flagged_count: number;
  created_at: string;
  updated_at: string;
}

export interface AnalyticsOverview {
  scope: string;
  total_classrooms: number;
  total_lessons_translated: number;
  total_translations_generated: number;
  average_quality_pct: number | null;
  flagged_translation_pct: number;
  human_review_completion_rate: number;
  total_teacher_reviews: number;
  status_distribution: Record<QualityStatusBadge, number>;
  language_usage: Array<{
    language_code: string;
    language_name: string;
    translations: number;
    flagged: number;
    avg_quality_pct: number | null;
  }>;
  performance_over_time: Array<{
    date: string;
    translations: number;
    flagged: number;
    avg_quality_pct: number | null;
  }>;
  recent_activity: Array<{
    id: string;
    source_preview: string;
    target_language: string;
    target_language_name: string;
    provider_mode: string;
    input_type: string;
    status_badge: QualityStatusBadge;
    quality_score: number | null;
    human_review_status: string;
    created_at: string;
  }>;
}

export interface EvaluationDataset {
  id: string;
  name: string;
  description: string;
  source_language: string;
  target_language: string;
  item_count: number;
  items: Array<{
    source_text: string;
    reference_text: string;
    human_adequacy_rating?: number | null;
    genuinely_inadequate?: boolean | null;
  }>;
  created_at: string;
}

export interface EvaluationItemResult {
  source_text: string;
  reference_text: string;
  baseline_translation: string;
  pipeline_translation: string;
  baseline_bleu: number;
  pipeline_bleu: number;
  baseline_chrf: number;
  pipeline_chrf: number;
  is_flagged: boolean;
  status_badge: QualityStatusBadge;
  quality_score: number | null;
  human_adequacy_rating: number | null;
  genuinely_inadequate: boolean | null;
}

export interface EvaluationResult {
  id: string;
  dataset_id: string;
  dataset_name: string | null;
  source_language: string | null;
  target_language: string | null;
  baseline_provider: string;
  pipeline_provider: string;
  baseline_bleu: number;
  pipeline_bleu: number;
  baseline_chrf: number;
  pipeline_chrf: number;
  quality_flag_precision: number | null;
  flagged_output_rate: number;
  avg_human_adequacy: number | null;
  item_results: EvaluationItemResult[];
  created_at: string;
}
