export type HttpVerb = "GET" | "POST" | "PUT" | "DELETE";

export interface MethodSummary {
  id: string;
  verb: HttpVerb;
  path: string;
}

export interface ServiceSummary {
  id: string;
  name: string;
  methods: MethodSummary[];
}

export interface ProjectSummary {
  id: string;
  name: string;
  services: ServiceSummary[];
}
