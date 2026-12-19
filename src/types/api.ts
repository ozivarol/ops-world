export type ErrorCode = "SERVICE_NOT_FOUND" | "METHOD_NOT_FOUND" | "UNKNOWN";

export interface ApiError {
  code: ErrorCode;
  message: string;
}
