import type { EntryValue } from "./project";

/** Wire shapes for POST /v1/systemone — docs/jev/api.md, docs/jev/images.md */

export interface JevRequest {
  state: string | EntryValue;
  model: string;
  questions: Record<string, QuestionPayload>;
  /** Image assets keyed by reference string — docs/jev/images.md#asset-fields. */
  assets?: Record<string, ImageAsset>;
}

/** Base64 image asset — docs/jev/images.md#asset-fields. */
export interface ImageAsset {
  type?: "image";
  format: "png" | "jpg" | "jpeg";
  data_base64: string;
}

export type QuestionPayload =
  | { type: "choice"; instructions: EntryValue; criteria: Record<string, EntryValue> }
  | { type: "score"; instructions: EntryValue; criteria: EntryValue[] }
  | { type: "noul"; instructions: EntryValue; criteria?: { true?: EntryValue; false?: EntryValue } }
  | { type: "box"; instructions: EntryValue };

export interface ChoiceAnswer {
  type: "choice";
  choice: string;
  probabilities: Record<string, number>;
  confidence: number;
}

export interface ScoreAnswer {
  type: "score";
  score: number;
  legend: Record<string, EntryValue>;
  probabilities: Record<string, number>;
  confidence: number;
}

export interface NoulAnswer {
  type: "noul";
  noul: number;
}

/** Box answer — docs/jev/primitives/box.md#response-structure. */
export interface BoxAnswer {
  type: "box";
  /** Edges as fractions of the image size, measured from the top-left corner. */
  box: { top: number; bottom: number; left: number; right: number };
  confidence: number;
}

export type Answer = ChoiceAnswer | ScoreAnswer | NoulAnswer | BoxAnswer;

export interface JevUsage {
  input_tokens?: number;
  output_tokens?: number;
}

export interface JevResponse {
  model: string;
  answers: Record<string, Answer>;
  usage?: JevUsage;
}
